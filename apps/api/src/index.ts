import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import mysql from "mysql2/promise";
import { createAdminRouter } from "./routes/admin";
import { createVideoUploadRouter } from "./routes/video-uploads";
import { getVideoStoragePaths, safeFinalPath } from "./lib/video-storage";
import { streamMp4 } from "./lib/video-stream";

dotenv.config();

const missingRequired: string[] = [];
for (const name of ["DB_HOST", "DB_PORT", "DB_USER", "DB_NAME"]) {
  if (!process.env[name]?.trim()) missingRequired.push(name);
}
if (!process.env.JWT_SECRET?.trim()) missingRequired.push("JWT_SECRET");
else if (process.env.JWT_SECRET.trim().length < 32) {
  console.error("JWT_SECRET harus memiliki minimal 32 karakter");
  process.exit(1);
}
if (missingRequired.length) {
  console.error(`Environment wajib tidak lengkap: ${missingRequired.join(", ")}`);
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
// FRONTEND_ORIGIN boleh berisi satu origin atau daftar origin dipisah koma.
// Default mengizinkan localhost dan 127.0.0.1 agar dev tidak gagal CORS
// hanya karena host yang diketik di browser berbeda.
const frontendOrigins = (process.env.FRONTEND_ORIGIN?.trim()
  ? process.env.FRONTEND_ORIGIN.split(",")
  : ["http://localhost:3000", "http://127.0.0.1:3000"]
).map((o) => o.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || frontendOrigins.includes(origin)),
}));
app.use(express.json({ limit:"1mb" }));
const videoStorage = getVideoStoragePaths();
const publicUploadsRoot=path.resolve(process.cwd(),"uploads");
const videoRelativeToPublic=path.relative(publicUploadsRoot,videoStorage.root);
const blockedVideoPaths=["/uploads/videos"];
if(!videoRelativeToPublic){
  blockedVideoPaths.push("/uploads");
}else if(videoRelativeToPublic!==".."&&!videoRelativeToPublic.startsWith(`..${path.sep}`)&&!path.isAbsolute(videoRelativeToPublic)){
  const configuredPath=`/uploads/${videoRelativeToPublic.split(path.sep).join("/")}`;
  if(!blockedVideoPaths.includes(configuredPath))blockedVideoPaths.push(configuredPath);
}
for(const blockedPath of blockedVideoPaths){
  app.use(blockedPath,(_req,res)=>res.status(404).json({error:"File video tidak tersedia secara statis"}));
}
app.use("/uploads", express.static(publicUploadsRoot));

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME,
});
function getPagination(req: express.Request): { page:number; limit:number; offset:number } | null {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
  if (!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100) return null;
  return {page,limit,offset:(page-1)*limit};
}

function publicArticle(row: mysql.RowDataPacket) {
  const result: Record<string, unknown> = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug },
    cover_url: row.cover_url,
    alt_text: row.alt_text,
    author: row.author,
    author_id: row.author_id,
    published_at: row.published_at,
    content_type: row.content_type,
  };
  if (row.content_type === "video") {
    result.video = {
      source_type: row.video_source_type,
      provider: row.video_provider,
      external_id: row.video_external_id,
      embed_url: row.video_provider === "youtube" && row.video_external_id
        ? `https://www.youtube.com/embed/${row.video_external_id}`
        : null,
      stream_url: row.video_source_type === "upload" ? `/api/articles/${row.slug}/video` : null,
    };
  }
  return result;
}

app.get("/health", (_req,res)=>res.json({status:"ok",service:"the-jogja-sun-api"}));

app.get("/api/categories", async (_req,res)=>{
  try {
    const [rows] = await pool.query(
      `SELECT c.id,c.name,c.slug,
       COUNT(CASE WHEN a.status='published' THEN 1 END) AS article_count
       FROM categories c
       LEFT JOIN articles a ON a.category_id=c.id
       WHERE c.is_active=1
       GROUP BY c.id,c.name,c.slug,c.sort_order
       ORDER BY c.sort_order ASC,c.name ASC`
    );
    res.json(rows);
  } catch {
    res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
  }
});

app.get("/api/articles", async (req,res)=>{
  const p=getPagination(req);
  if(!p){res.status(400).json({error:"Parameter pagination tidak valid"});return;}
  if(req.query.q!==undefined){
    const q=String(req.query.q);
    if(q.length<2||q.length>100){res.status(400).json({error:"q harus 2 sampai 100 karakter"});return;}
  }
  if(req.query.category!==undefined){
    if(typeof req.query.category!== "string"){res.status(400).json({error:"Kategori tidak valid"});return;}
  }
  if(req.query.content_type!==undefined&&(req.query.content_type!=="article"&&req.query.content_type!=="video")){
    res.status(400).json({error:"Tipe konten tidak valid"});return;
  }
  try {
    const where=["a.status='published'"];
    const params:unknown[]=[];
    if(req.query.category!==undefined){
      const [categoryRows]=await pool.query("SELECT id,is_active FROM categories WHERE slug=?",[String(req.query.category)]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!categoryRows.length||categoryRows[0].is_active!==1){res.status(400).json({error:"Kategori tidak aktif atau tidak ditemukan"});return;}
      where.push("c.slug=?");params.push(String(req.query.category));
    }
    if(req.query.content_type!==undefined){where.push("a.content_type=?");params.push(String(req.query.content_type));}
    let searchPattern: string | null = null;
    if(req.query.q!==undefined){
      // Substring LIKE, bukan FULLTEXT MATCH: pada InnoDB baris baru masuk
      // FTS pending-list dan tidak tercari sampai OPTIMIZE TABLE dijalankan.
      const escaped=String(req.query.q).replace(/\\/g,"\\\\").replace(/%/g,"\\%").replace(/_/g,"\\_");
      searchPattern=`%${escaped}%`;
      where.push("(a.title LIKE ? OR a.excerpt LIKE ? OR a.content LIKE ? OR a.author LIKE ?)");
      params.push(searchPattern,searchPattern,searchPattern,searchPattern);
    }
    const whereSql=`WHERE ${where.join(" AND ")}`;
    const [countRows]=await pool.query(
      `SELECT COUNT(*) AS total FROM articles a LEFT JOIN categories c ON c.id=a.category_id ${whereSql}`,params
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    const order=searchPattern!==null
      ? "ORDER BY (a.title LIKE ?) DESC,(a.excerpt LIKE ?) DESC,a.published_at DESC"
      : "ORDER BY a.published_at DESC";
    const orderParams=searchPattern!==null?[searchPattern,searchPattern]:[];
    const [rows]=await pool.query(
      `SELECT a.*,c.id AS category_id,c.name AS category_name,c.slug AS category_slug
       FROM articles a LEFT JOIN categories c ON c.id=a.category_id ${whereSql}
       ${order} LIMIT ? OFFSET ?`,
      [...params,...orderParams,p.limit,p.offset]
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    const total=countRows[0].total;
    res.json({data:rows.map(publicArticle),pagination:{page:p.page,limit:p.limit,total,total_pages:Math.ceil(total/p.limit)}});
  } catch {
    res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
  }
});

app.get("/api/articles/:slug", async (req,res)=>{
  try {
    const [rows]=await pool.query(
      `SELECT a.*,c.id AS category_id,c.name AS category_name,c.slug AS category_slug
       FROM articles a LEFT JOIN categories c ON c.id=a.category_id
       WHERE a.slug=? AND a.status='published'`,
      [req.params.slug]
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    if(!rows.length){res.status(404).json({error:"Artikel tidak ditemukan"});return;}
    res.json(publicArticle(rows[0]));
  } catch {
    res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
  }
});

async function streamPublishedVideo(slug: string, req: express.Request, res: express.Response): Promise<void> {
  try {
    const [rows]=await pool.query(
      "SELECT video_source_type,video_file_path FROM articles WHERE slug=? AND status='published' AND content_type='video'",
      [slug]
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    if(!rows.length||rows[0].video_source_type!=="upload"||!rows[0].video_file_path){
      res.status(404).json({error:"Video tidak ditemukan"});return;
    }
    const filePath=safeFinalPath(videoStorage.root,rows[0].video_file_path);
    if(!filePath){res.status(404).json({error:"Video tidak ditemukan"});return;}
    await streamMp4(filePath,req,res,true);
  } catch {
    res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
  }
}
app.get("/api/articles/:slug/video", (req,res)=>streamPublishedVideo(req.params.slug,req,res));
app.head("/api/articles/:slug/video", (req,res)=>streamPublishedVideo(req.params.slug,req,res));

app.use("/api/admin/video-uploads", createVideoUploadRouter(pool));
app.use("/api/admin", createAdminRouter(pool));

app.use((_req,res)=>res.status(404).json({error:"Rute tidak ditemukan"}));
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  if(err instanceof SyntaxError){res.status(400).json({error:"Body JSON tidak valid"});return;}
  if(typeof err==="object"&&err!==null&&(err as {status?:number}).status===413){res.status(400).json({error:"Ukuran body terlalu besar"});return;}
  res.status(500).json({error:"Terjadi kesalahan pada server"});
});

const PORT=process.env.PORT??4000;
app.listen(PORT,()=>console.log(`API running on http://localhost:${PORT}`));
