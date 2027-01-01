param(
    [string]$Email,
    [string]$Password,
    [string]$VideoPath,
    [string]$PosterPath
)

$ErrorActionPreference = 'Stop'

$baseUrl = 'http://localhost:4000'
$headers = $null
$uploadId = $null
$uploadIds = @()
$articleId = $null
$initialTotal = $null
$initialTotalKnown = $false
$passwordPointer = [IntPtr]::Zero
$posterFilePath = $null
$invalidMediaPath = $null
$articleCleanupSucceeded = $false
$results = @()

function Invoke-ApiRequest {
    param([string]$Method,[string]$Uri,[hashtable]$Headers,$Body,[string]$ContentType,[string]$InFile)
    # Invoke-WebRequest di PowerShell 5.1 menolak header Range; gunakan HttpWebRequest untuknya.
    if ($null -ne $Headers -and $Headers.ContainsKey('Range')) {
        $webRequest=[Net.HttpWebRequest]::Create($Uri)
        $webRequest.Method=$Method
        $webRequest.Timeout=60000
        foreach ($key in $Headers.Keys) {
            if ($key -eq 'Range') {
                $rangeMatch=[regex]::Match([string]$Headers[$key],'^bytes=(\d*)-(\d*)$')
                if (-not $rangeMatch.Success) { throw "Format Range tidak dikenali: $($Headers[$key])" }
                if ($rangeMatch.Groups[1].Value -eq '') {
                    $webRequest.AddRange([long]$rangeMatch.Groups[2].Value)
                } elseif ($rangeMatch.Groups[2].Value -eq '') {
                    $webRequest.AddRange([long]$rangeMatch.Groups[1].Value)
                } else {
                    $webRequest.AddRange([long]$rangeMatch.Groups[1].Value,[long]$rangeMatch.Groups[2].Value)
                }
            } else {
                $webRequest.Headers.Set($key,[string]$Headers[$key])
            }
        }
        try {
            $webResponse=$webRequest.GetResponse()
            $status=[int]$webResponse.StatusCode
            $reader=New-Object IO.StreamReader($webResponse.GetResponseStream())
            try { $responseBody=$reader.ReadToEnd() } finally { $reader.Dispose() }
            $responseHeaders=@{}
            foreach ($key in $webResponse.Headers.AllKeys) { $responseHeaders[$key]=$webResponse.Headers[$key] }
            $webResponse.Dispose()
            return [pscustomobject]@{ Status=$status; Body=$responseBody; Headers=$responseHeaders }
        } catch {
            $status=0
            $innerException=$_.Exception
            while ($innerException.InnerException) { $innerException=$innerException.InnerException }
            if ($innerException -is [Net.WebException] -and $null -ne $innerException.Response) {
                $status=[int]$innerException.Response.StatusCode
                try {
                    $reader=New-Object IO.StreamReader($innerException.Response.GetResponseStream())
                    try { $responseBody=$reader.ReadToEnd() } finally { $reader.Dispose() }
                } catch { $responseBody=$innerException.Message }
                return [pscustomobject]@{ Status=$status; Body=$responseBody; Headers=$null }
            }
            return [pscustomobject]@{ Status=0; Body=$innerException.Message; Headers=$null }
        }
    }
    $parameters = @{ Method=$Method; Uri=$Uri; UseBasicParsing=$true; TimeoutSec=60 }
    $tempBodyPath=$null
    if ($null -ne $Headers) { $parameters.Headers=$Headers }
    if ($null -ne $Body) {
        if ($Body -is [byte[]]) {
            $tempBodyPath=Join-Path ([IO.Path]::GetTempPath()) ('jogja-api-body-' + [guid]::NewGuid().ToString('N') + '.tmp')
            [IO.File]::WriteAllBytes($tempBodyPath,$Body)
            $parameters.InFile=$tempBodyPath
        } else { $parameters.Body=$Body }
    }
    if ($InFile) { $parameters.InFile=$InFile }
    if ($ContentType) { $parameters.ContentType=$ContentType }
    try {
        $response=Invoke-WebRequest @parameters
        return [pscustomobject]@{ Status=[int]$response.StatusCode; Body=[string]$response.Content; Headers=$response.Headers }
    } catch {
        $status=0
        if ($null -ne $_.Exception.Response) { $status=[int]$_.Exception.Response.StatusCode }
        $raw=$_.ErrorDetails.Message
        if ([string]::IsNullOrWhiteSpace($raw)) { $raw=$_.Exception.Message }
        return [pscustomobject]@{ Status=$status; Body=$raw; Headers=$null }
    } finally {
        if ($null -ne $tempBodyPath -and (Test-Path -LiteralPath $tempBodyPath)) {
            Remove-Item -LiteralPath $tempBodyPath -Force
        }
    }
}

function Require-Status {
    param([string]$Name,[object]$Response,[int]$Expected)
    $passed=([int]$Response.Status -eq $Expected)
    $script:results += [pscustomobject]@{ Target=$Name; Expected=$Expected; Actual=[int]$Response.Status; Passed=$passed }
    if (-not $passed) { throw "$Name gagal: status $($Response.Status), body $($Response.Body)" }
}

function Send-Chunk {
    param([string]$Id,[int]$Index,[byte[]]$Bytes,[switch]$InvalidChecksum)
    $sha=[Security.Cryptography.SHA256]::Create()
    try { $checksum=([BitConverter]::ToString($sha.ComputeHash($Bytes))).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
    if ($InvalidChecksum) {
        $replacement=if ($checksum.Substring(0,1) -eq '0') {'1'} else {'0'}
        $checksum=$replacement+$checksum.Substring(1)
    }
    return Invoke-ApiRequest -Method PUT -Uri "$baseUrl/api/admin/video-uploads/$Id/chunks/$Index" `
        -Headers (@{Authorization=$script:headers.Authorization;'X-Chunk-SHA256'=$checksum}) `
        -Body $Bytes -ContentType 'application/octet-stream'
}

function Send-Poster {
    param([string]$Path)
    $boundary='----JogjaSunPoster' + [guid]::NewGuid().ToString('N')
    $file=Get-Item -LiteralPath $Path
    $prefix="--$boundary`r`nContent-Disposition: form-data; name=`"cover`"; filename=`"$($file.Name)`"`r`nContent-Type: application/octet-stream`r`n`r`n"
    $suffix="`r`n--$boundary--`r`n"
    $memory=New-Object IO.MemoryStream
    $multipartPath=Join-Path ([IO.Path]::GetTempPath()) ('jogja-poster-' + [guid]::NewGuid().ToString('N') + '.tmp')
    try {
        $prefixBytes=[Text.Encoding]::UTF8.GetBytes($prefix)
        $fileBytes=[IO.File]::ReadAllBytes($Path)
        $suffixBytes=[Text.Encoding]::UTF8.GetBytes($suffix)
        $memory.Write($prefixBytes,0,$prefixBytes.Length)
        $memory.Write($fileBytes,0,$fileBytes.Length)
        $memory.Write($suffixBytes,0,$suffixBytes.Length)
        [IO.File]::WriteAllBytes($multipartPath,$memory.ToArray())
        return Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/upload" `
            -Headers @{Authorization=$script:headers.Authorization} -InFile $multipartPath `
            -ContentType "multipart/form-data; boundary=$boundary"
    } finally {
        $memory.Dispose()
        if (Test-Path -LiteralPath $multipartPath) { Remove-Item -LiteralPath $multipartPath -Force }
    }
}

try {
    if ($Email) { $email=$Email } else { $email=Read-Host 'Email admin' }
    if ($Password) { $password=$Password } else {
        $secure=Read-Host 'Password admin' -AsSecureString
        $passwordPointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        $password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    }
    if (-not $VideoPath) { $videoPath=Read-Host 'Path file MP4 valid untuk tes' } else { $videoPath=$VideoPath }
    if (-not (Test-Path -LiteralPath $videoPath -PathType Leaf)) { throw 'File MP4 tidak ditemukan.' }
    $videoPath=(Resolve-Path -LiteralPath $videoPath).Path
    $videoFile=Get-Item -LiteralPath $videoPath
    if ($videoFile.Extension -ine '.mp4' -or $videoFile.Length -le 0 -or $videoFile.Length -gt 20MB) {
        throw 'Pilih MP4 kecil dengan ukuran 1 byte sampai 20 MiB.'
    }
    if (-not $PosterPath) { $posterPath=Read-Host 'Path file poster JPG/PNG/WebP (maksimum 2 MiB)' } else { $posterPath=$PosterPath }
    if (-not (Test-Path -LiteralPath $posterPath -PathType Leaf)) { throw 'File poster tidak ditemukan.' }
    $posterPath=(Resolve-Path -LiteralPath $posterPath).Path
    if ((Get-Item -LiteralPath $posterPath).Length -le 0 -or (Get-Item -LiteralPath $posterPath).Length -gt 2MB) {
        throw 'Ukuran file poster harus 1 byte sampai 2 MiB.'
    }
    if ([IO.Path]::GetExtension($posterPath) -notin @('.jpg','.jpeg','.png','.webp')) {
        throw 'Poster harus berekstensi .jpg, .jpeg, .png, atau .webp.'
    }

    $login=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/login" `
        -Body (@{email=$email.Trim();password=$password}|ConvertTo-Json -Compress) -ContentType 'application/json'
    Require-Status 'Login admin' $login 200
    $loginData=$login.Body|ConvertFrom-Json
    if ([string]::IsNullOrWhiteSpace([string]$loginData.token)) {
        throw "Login response tidak berisi token. Field tersedia: $(@($loginData.PSObject.Properties.Name) -join ', '); token ada: false."
    }
    $headers=@{Authorization="Bearer $([string]$loginData.token)"}
    Write-Output "Login response fields: $(@($loginData.PSObject.Properties.Name) -join ', '); token ada: true; skema header: Bearer"

    $health=Invoke-ApiRequest -Method GET -Uri "$baseUrl/health"
    Require-Status 'Health' $health 200
    $unauthorized=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/me"
    Require-Status 'GET me tanpa token' $unauthorized 401
    $initial=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/articles?limit=1" -Headers $headers
    Require-Status 'Membaca total artikel awal' $initial 200
    $initialTotal=[int](($initial.Body|ConvertFrom-Json).pagination.total)
    $initialTotalKnown=$true
    if ($initialTotal -ne 0) { throw "Tes harus dimulai dengan 0 artikel; jumlah awal: $initialTotal." }
    $categories=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/categories"
    Require-Status 'Membaca kategori aktif' $categories 200
    $categoryJson=$categories.Body|ConvertFrom-Json
    $categoryData=@($categoryJson)
    if ($categoryData.Count -lt 1) { throw 'Tidak ada kategori aktif untuk artikel tes.' }
    $categoryId=[int]$categoryData[0].id
    $stats=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/stats" -Headers $headers
    Require-Status 'Statistik kuota video' $stats 200
    if ($null -eq ($stats.Body|ConvertFrom-Json).video_storage) { throw 'Field video_storage tidak ditemukan pada statistik.' }
    $results += [pscustomobject]@{Target='Envelope kuota video';Expected='video_storage';Actual='video_storage';Passed=$true}

    $invalidInit=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads" -Headers $headers `
        -Body (@{filename='bad.mov';mime_type='video/quicktime';size_bytes=1234}|ConvertTo-Json -Compress) -ContentType 'application/json'
    Require-Status 'Format upload selain MP4 ditolak' $invalidInit 400

    $chunkSize=1*1024*1024

    $invalidMediaPath=Join-Path ([IO.Path]::GetTempPath()) ('jogja-not-mp4-' + [guid]::NewGuid().ToString('N') + '.mp4')
    [IO.File]::WriteAllBytes($invalidMediaPath,[Text.Encoding]::ASCII.GetBytes('not an MP4 fixture'))
    $invalidFile=Get-Item -LiteralPath $invalidMediaPath
    $invalidSession=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads" -Headers $headers `
        -Body (@{filename=$invalidFile.Name;mime_type='video/mp4';size_bytes=[long]$invalidFile.Length;chunk_size=$chunkSize}|ConvertTo-Json -Compress) `
        -ContentType 'application/json'
    Require-Status 'Membuat sesi untuk file non-MP4' $invalidSession 201
    $invalidUploadId=[string](($invalidSession.Body|ConvertFrom-Json).upload_id)
    $uploadIds+=,$invalidUploadId
    $invalidChunk=Send-Chunk -Id $invalidUploadId -Index 0 -Bytes ([IO.File]::ReadAllBytes($invalidMediaPath))
    Require-Status 'Mengirim file non-MP4' $invalidChunk 200
    $invalidComplete=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads/$invalidUploadId/complete" `
        -Headers $headers -Body '{}' -ContentType 'application/json'
    Require-Status 'File bukan MP4 ditolak parser' $invalidComplete 400
    $invalidCancel=Invoke-ApiRequest -Method DELETE -Uri "$baseUrl/api/admin/video-uploads/$invalidUploadId" -Headers $headers
    Require-Status 'Cleanup sesi file invalid' $invalidCancel 200

    $init=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads" -Headers $headers `
        -Body (@{filename=$videoFile.Name;mime_type='video/mp4';size_bytes=[long]$videoFile.Length;chunk_size=$chunkSize}|ConvertTo-Json -Compress) `
        -ContentType 'application/json'
    Require-Status 'Membuat sesi upload' $init 201
    $initData=$init.Body|ConvertFrom-Json
    $uploadId=[string]$initData.upload_id
    $uploadIds+=,$uploadId
    $stream=[IO.File]::OpenRead($videoPath)
    try {
        $buffer=New-Object byte[] $chunkSize
        for ($index=0; $index -lt [int]$initData.total_chunks; $index++) {
            $wanted=[Math]::Min($chunkSize,[int]($videoFile.Length-$stream.Position))
            $read=0
            while ($read -lt $wanted) { $read += $stream.Read($buffer,$read,$wanted-$read) }
            $chunk=New-Object byte[] $wanted
            [Array]::Copy($buffer,$chunk,$wanted)
            if ($index -eq 0) {
                $badChecksum=Send-Chunk -Id $uploadId -Index $index -Bytes $chunk -InvalidChecksum
                Require-Status 'Checksum chunk salah ditolak' $badChecksum 400
            }
            $sent=Send-Chunk -Id $uploadId -Index $index -Bytes $chunk
            Require-Status "Mengirim chunk $index" $sent 200
            if ($index -eq 0) {
                $repeat=Send-Chunk -Id $uploadId -Index $index -Bytes $chunk
                Require-Status 'Chunk identik idempotent' $repeat 200
                if (-not ($repeat.Body|ConvertFrom-Json).repeated) { throw 'Pengiriman ulang chunk identik tidak ditandai repeated.' }
                $conflictBytes=[byte[]]$chunk.Clone()
                $conflictBytes[0]=$conflictBytes[0] -bxor 1
                $conflict=Send-Chunk -Id $uploadId -Index $index -Bytes $conflictBytes
                Require-Status 'Chunk berbeda pada index sama ditolak' $conflict 409
                $resume=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/video-uploads/$uploadId" -Headers $headers
                Require-Status 'Resume setelah chunk pertama' $resume 200
                if (-not (@(($resume.Body|ConvertFrom-Json).received_chunks) -contains 0)) {
                    throw 'Endpoint resume belum mencatat chunk pertama.'
                }
            }
        }
    } finally { $stream.Dispose() }

    $status=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/video-uploads/$uploadId" -Headers $headers
    Require-Status 'Resume/status upload' $status 200
    $statusData=$status.Body|ConvertFrom-Json
    if (@($statusData.received_chunks).Count -ne [int]$initData.total_chunks -or
        [long]$statusData.received_bytes -ne [long]$videoFile.Length) {
        throw 'Status resume tidak melaporkan semua chunk.'
    }
    $complete=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads/$uploadId/complete" `
        -Headers $headers -Body '{}' -ContentType 'application/json'
    Require-Status 'Validasi dan finalisasi MP4' $complete 200
    if (($complete.Body|ConvertFrom-Json).validator -ne 'builtin-mp4-parser') {
        throw 'Finalisasi tidak menggunakan parser MP4 bawaan; jalankan API tanpa FFPROBE_PATH.'
    }
    $results += [pscustomobject]@{Target='Finalisasi memakai parser bawaan';Expected='builtin-mp4-parser';Actual='builtin-mp4-parser';Passed=$true}

    $articleTitle='VideoTesTahap2B-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    $create=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/articles" -Headers $headers `
        -Body (@{title=$articleTitle;excerpt='Tes upload resumable';category_id=$categoryId;status='draft';content_type='video';video_source_type='upload';video_upload_id=$uploadId}|ConvertTo-Json -Compress) `
        -ContentType 'application/json'
    Require-Status 'Membuat draft dengan video upload' $create 201
    $articleId=[int](($create.Body|ConvertFrom-Json).id)
    $preview=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/articles/$articleId/video" `
        -Headers (@{Authorization=$headers.Authorization;Range='bytes=0-31'})
    Require-Status 'Preview draft byte range' $preview 206
    $createdArticle=$create.Body|ConvertFrom-Json
    $publicBefore=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/articles/$($createdArticle.slug)/video"
    if ($publicBefore.Status -ne 404) { throw "Draft tidak boleh tersedia publik: status $($publicBefore.Status)." }
    $results += [pscustomobject]@{Target='Draft tidak tersedia publik';Expected=404;Actual=$publicBefore.Status;Passed=$true}

    $publishWithoutPoster=Invoke-ApiRequest -Method PUT -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers `
        -Body (@{status='published'}|ConvertTo-Json -Compress) -ContentType 'application/json'
    Require-Status 'Publish tanpa poster ditolak' $publishWithoutPoster 400
    $poster=Send-Poster -Path $posterPath
    Require-Status 'Upload poster melalui endpoint' $poster 200
    $posterUrl=[string](($poster.Body|ConvertFrom-Json).url)
    if ([string]::IsNullOrWhiteSpace($posterUrl)) { throw 'Endpoint upload poster tidak mengembalikan URL.' }
    $posterMatch=[regex]::Match($posterUrl,'^/uploads/([0-9a-f]{32}\.(?:jpg|png|webp))$')
    if (-not $posterMatch.Success) { throw 'Endpoint poster mengembalikan path upload yang tidak dikenal.' }
    $posterFilePath=Join-Path $PSScriptRoot ('uploads\' + $posterMatch.Groups[1].Value)
    $results += [pscustomobject]@{Target='Poster diunggah';Expected='URL';Actual='URL';Passed=$true}
    $publish=Invoke-ApiRequest -Method PUT -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers `
        -Body (@{status='published';cover_url=$posterUrl}|ConvertTo-Json -Compress) -ContentType 'application/json'
    Require-Status 'Publish video upload dengan poster' $publish 200
    $detail=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/articles/$($createdArticle.slug)"
    Require-Status 'Detail video published' $detail 200
    $detailData=$detail.Body|ConvertFrom-Json
    $streamUrl=[string]$detailData.video.stream_url
    if ([string]::IsNullOrWhiteSpace($streamUrl)) { throw 'Detail video tidak mengembalikan stream_url.' }
    $range=Invoke-ApiRequest -Method GET -Uri "$baseUrl$streamUrl" -Headers @{Range='bytes=0-31'}
    Require-Status 'Streaming publik byte range' $range 206
    $head=Invoke-ApiRequest -Method HEAD -Uri "$baseUrl$streamUrl"
    Require-Status 'Streaming publik HEAD' $head 200
    $badRange=Invoke-ApiRequest -Method GET -Uri "$baseUrl$streamUrl" -Headers @{Range='bytes=999999999999-'}
    Require-Status 'Range di luar ukuran ditolak' $badRange 416

    $cancelSession=Invoke-ApiRequest -Method POST -Uri "$baseUrl/api/admin/video-uploads" -Headers $headers `
        -Body (@{filename=$videoFile.Name;mime_type='video/mp4';size_bytes=[long]$videoFile.Length;chunk_size=$chunkSize}|ConvertTo-Json -Compress) `
        -ContentType 'application/json'
    Require-Status 'Membuat sesi untuk uji cancel' $cancelSession 201
    $cancelId=[string](($cancelSession.Body|ConvertFrom-Json).upload_id)
    $uploadIds+=,$cancelId
    $cancel=Invoke-ApiRequest -Method DELETE -Uri "$baseUrl/api/admin/video-uploads/$cancelId" -Headers $headers
    Require-Status 'Cancel sesi upload' $cancel 200
    $cancelCheck=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/video-uploads/$cancelId" -Headers $headers
    Require-Status 'Sesi cancel dihapus' $cancelCheck 404
}
finally {
    if ($null -ne $articleId -and $null -ne $headers) {
        $deleted=Invoke-ApiRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers
        if ($deleted.Status -ne 200) {
            Write-Warning "Cleanup artikel gagal: HTTP $($deleted.Status)."
        } elseif (($deleted.Body|ConvertFrom-Json).cleanup_pending) {
            Write-Warning 'Artikel terhapus, tetapi pembersihan file video masih tertunda.'
            $results += [pscustomobject]@{Target='File video artikel dibersihkan';Expected=$false;Actual=$true;Passed=$false}
        } else {
            $articleCleanupSucceeded = $true
            $results += [pscustomobject]@{Target='File video artikel dibersihkan';Expected=$false;Actual=$false;Passed=$true}
        }
    } elseif ($null -eq $articleId) {
        $articleCleanupSucceeded = $true
    }
    if ($null -ne $posterFilePath -and $articleCleanupSucceeded -and (Test-Path -LiteralPath $posterFilePath)) {
        try {
            Remove-Item -LiteralPath $posterFilePath -Force -ErrorAction Stop
            $posterRemoved=-not (Test-Path -LiteralPath $posterFilePath)
            $results += [pscustomobject]@{Target='File poster tes dibersihkan';Expected=$true;Actual=$posterRemoved;Passed=$posterRemoved}
        } catch {
            Write-Warning 'File poster tes tidak dapat dibersihkan otomatis.'
            $results += [pscustomobject]@{Target='File poster tes dibersihkan';Expected=$true;Actual=$false;Passed=$false}
        }
    }
    if ($null -ne $headers) {
        foreach ($cleanupUploadId in $uploadIds) {
            $uploadBeforeCleanup=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/video-uploads/$cleanupUploadId" -Headers $headers
            if ($uploadBeforeCleanup.Status -eq 200) {
                $cancel=Invoke-ApiRequest -Method DELETE -Uri "$baseUrl/api/admin/video-uploads/$cleanupUploadId" -Headers $headers
                if ($cancel.Status -notin @(200,404,409)) { Write-Warning "Cleanup sesi upload gagal: HTTP $($cancel.Status)." }
            }
        }
    }
    if ($null -ne $headers) {
        foreach ($cleanupUploadId in $uploadIds) {
            $uploadAfterCleanup=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/video-uploads/$cleanupUploadId" -Headers $headers
            $cleaned=($uploadAfterCleanup.Status -eq 404)
            $results += [pscustomobject]@{Target="Sesi upload $cleanupUploadId dibersihkan";Expected=404;Actual=$uploadAfterCleanup.Status;Passed=$cleaned}
            if (-not $cleaned) { Write-Warning "Sesi upload tes masih tersisa: HTTP $($uploadAfterCleanup.Status)." }
        }
    }
    if ($initialTotalKnown -and $null -ne $headers) {
        $final=Invoke-ApiRequest -Method GET -Uri "$baseUrl/api/admin/articles?limit=1" -Headers $headers
        if ($final.Status -eq 200) {
            $finalTotal=[int](($final.Body|ConvertFrom-Json).pagination.total)
            $passed=($finalTotal -eq $initialTotal)
            $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected=$initialTotal;Actual=$finalTotal;Passed=$passed}
        } else {
            $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected=$initialTotal;Actual="Unknown (HTTP $($final.Status))";Passed=$false}
        }
    } else {
        $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected='Unknown';Actual='Unknown';Passed=$false}
    }
    if ($results.Count) { $results | Format-Table -AutoSize }
    if ($passwordPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer) }
    if ($null -ne $invalidMediaPath -and (Test-Path -LiteralPath $invalidMediaPath)) { Remove-Item -LiteralPath $invalidMediaPath -Force }
    Remove-Variable password -ErrorAction SilentlyContinue
}
