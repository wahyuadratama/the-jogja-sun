$ErrorActionPreference = 'Stop'

$baseUrl = 'http://localhost:4000'
$articleId = $null
$uploadedUrl = $null
$headers = $null
$initialCount = $null
$publishedAtBeforeEdit = $null
$results = @()

$testDirectory = Join-Path $env:TEMP ('the-jogja-sun-backend-test-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $testDirectory -Force | Out-Null

function Invoke-JsonRequest {
    param(
        [Parameter(Mandatory = $true)][ValidateSet('GET','POST','PUT','DELETE')][string]$Method,
        [Parameter(Mandatory = $true)][string]$Uri,
        [hashtable]$Headers,
        [object]$Body
    )

    $parameters = @{
        Method = $Method
        Uri = $Uri
        UseBasicParsing = $true
        TimeoutSec = 15
    }
    if ($null -ne $Headers) { $parameters.Headers = $Headers }
    if ($null -ne $Body) {
        $parameters.ContentType = 'application/json'
        $parameters.Body = ($Body | ConvertTo-Json -Depth 10 -Compress)
    }

    try {
        $response = Invoke-WebRequest @parameters
        return [pscustomobject]@{ Status = [int]$response.StatusCode; Body = [string]$response.Content }
    }
    catch {
        $status = [int]$_.Exception.Response.StatusCode
        $rawBody = $_.ErrorDetails.Message
        if ([string]::IsNullOrWhiteSpace($rawBody)) { $rawBody = $_.Exception.Message }
        return [pscustomobject]@{ Status = $status; Body = $rawBody }
    }
}

function Require-Status {
    param([string]$Name, [object]$Response, [int]$Expected)
    $passed = [int]$Response.Status -eq $Expected
    $script:results += [pscustomobject]@{ Target = $Name; Expected = $Expected; Actual = [int]$Response.Status; Passed = $passed }
    if (-not $passed) { throw "$Name gagal: status $($Response.Status), body $($Response.Body)" }
}

try {
    $email = Read-Host 'Email admin'
    $securePassword = Read-Host 'Password admin' -AsSecureString
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)

    $loginBody = @{ email = $email.Trim(); password = $plainPassword }
    $login = Invoke-JsonRequest -Method 'POST' -Uri "$baseUrl/api/admin/login" -Body $loginBody
    Require-Status -Name 'Login admin berhasil' -Response $login -Expected 200

    $loginData = $login.Body | ConvertFrom-Json
    if ([string]::IsNullOrWhiteSpace([string]$loginData.token)) { throw 'Login berhasil tanpa token.' }
    $headers = @{ Authorization = "Bearer $([string]$loginData.token)" }

    $initialResponse = Invoke-JsonRequest -Method 'GET' -Uri "$baseUrl/api/admin/articles" -Headers $headers
    Require-Status -Name 'Membaca jumlah artikel awal' -Response $initialResponse -Expected 200
    $initialCount = @($initialResponse.Body | ConvertFrom-Json).Count

    $postWithoutTitle = Invoke-JsonRequest -Method 'POST' -Uri "$baseUrl/api/admin/articles" -Headers $headers -Body @{
        category = 'Budaya'; status = 'draft'
    }
    Require-Status -Name 'POST tanpa title' -Response $postWithoutTitle -Expected 400

    $postUnknownCategory = Invoke-JsonRequest -Method 'POST' -Uri "$baseUrl/api/admin/articles" -Headers $headers -Body @{
        title = '[TEST] Artikel Tahap 1'; category = 'Kategori Tidak Ada'; status = 'draft'
    }
    Require-Status -Name 'POST kategori tidak dikenal' -Response $postUnknownCategory -Expected 400

    $postInvalidStatus = Invoke-JsonRequest -Method 'POST' -Uri "$baseUrl/api/admin/articles" -Headers $headers -Body @{
        title = '[TEST] Artikel Tahap 1'; category = 'Budaya'; status = 'arbitrary'
    }
    Require-Status -Name 'POST status invalid' -Response $postInvalidStatus -Expected 400

    $created = Invoke-JsonRequest -Method 'POST' -Uri "$baseUrl/api/admin/articles" -Headers $headers -Body @{
        title = '[TEST] Artikel Tahap 1'; excerpt = 'Artikel tes verifikasi backend'; content = 'Isi artikel tes.';
        category = 'Budaya'; author = 'Administrator'; status = 'draft'
    }
    Require-Status -Name 'POST artikel draft tes' -Response $created -Expected 201
    $createdData = $created.Body | ConvertFrom-Json
    $articleId = [int]$createdData.id

    $publicArticles = Invoke-JsonRequest -Method 'GET' -Uri "$baseUrl/api/articles"
    Require-Status -Name 'Artikel draft tidak publik' -Response $publicArticles -Expected 200
    $draftVisible = @($publicArticles.Body | ConvertFrom-Json | Where-Object { $_.slug -eq $createdData.slug }).Count
    if ($draftVisible -ne 0) { throw 'Artikel draft tes muncul di endpoint publik.' }
    $results += [pscustomobject]@{ Target = 'Artikel draft tidak publik'; Expected = 'Tidak muncul'; Actual = 'Tidak muncul'; Passed = $true }

    $publish = Invoke-JsonRequest -Method 'PUT' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers -Body @{
        status = 'published'
    }
    Require-Status -Name 'Publish artikel tes' -Response $publish -Expected 200
    $publishedDetail = Invoke-JsonRequest -Method 'GET' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers
    Require-Status -Name 'Membaca published_at setelah publish' -Response $publishedDetail -Expected 200
    $publishedData = $publishedDetail.Body | ConvertFrom-Json
    $publishedAtBeforeEdit = [string]$publishedData.published_at
    if ([string]::IsNullOrWhiteSpace($publishedAtBeforeEdit)) { throw 'published_at tidak terisi setelah publish.' }
    $results += [pscustomobject]@{ Target = 'published_at terisi'; Expected = 'Terisi'; Actual = 'Terisi'; Passed = $true }

    $editTitle = Invoke-JsonRequest -Method 'PUT' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers -Body @{
        title = '[TEST] Artikel Tahap 1 - Diedit'
    }
    Require-Status -Name 'Edit judul tanpa published_at' -Response $editTitle -Expected 200
    $editedDetail = Invoke-JsonRequest -Method 'GET' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers
    Require-Status -Name 'Membaca published_at setelah edit judul' -Response $editedDetail -Expected 200
    $publishedAtAfterEdit = [string](($editedDetail.Body | ConvertFrom-Json).published_at)
    if ($publishedAtAfterEdit -ne $publishedAtBeforeEdit) { throw 'published_at berubah saat edit judul tanpa field tersebut.' }
    $results += [pscustomobject]@{ Target = 'published_at tidak berubah saat edit'; Expected = $publishedAtBeforeEdit; Actual = $publishedAtAfterEdit; Passed = $true }

    $invalidPutStatus = Invoke-JsonRequest -Method 'PUT' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers -Body @{
        status = 'invalid'
    }
    Require-Status -Name 'PUT status invalid' -Response $invalidPutStatus -Expected 400

    $invalidPutCategory = Invoke-JsonRequest -Method 'PUT' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers -Body @{
        category = 'Kategori Tidak Ada'
    }
    Require-Status -Name 'PUT kategori tidak dikenal' -Response $invalidPutCategory -Expected 400

    $textJpg = Join-Path $testDirectory 'fake.jpg'
    Set-Content -Path $textJpg -Value 'bukan gambar' -Encoding ASCII
    $fakeUpload = & curl.exe -s -i --max-time 15 -X POST -H "Authorization: Bearer $($loginData.token)" -F "cover=@$textJpg" "$baseUrl/api/admin/upload"
    $fakeUploadText = ($fakeUpload | Out-String)
    if ($fakeUploadText -notmatch '400') { throw "Upload teks .jpg tidak ditolak 400: $fakeUploadText" }
    $results += [pscustomobject]@{ Target = 'Upload teks diganti .jpg'; Expected = '400'; Actual = '400'; Passed = $true }

    $pngFile = Join-Path $testDirectory 'valid.png'
    [IO.File]::WriteAllBytes($pngFile, [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='))
    $pngUploadOutput = & curl.exe -s -i --max-time 15 -X POST -H "Authorization: Bearer $($loginData.token)" -F "cover=@$pngFile" "$baseUrl/api/admin/upload"
    $pngUploadText = ($pngUploadOutput | Out-String)
    if ($pngUploadText -notmatch '200 OK') { throw "Upload PNG gagal: $pngUploadText" }
    if ($pngUploadText -match '"url":"([^"]+)"') { $uploadedUrl = $Matches[1] }
    if ([string]::IsNullOrWhiteSpace($uploadedUrl)) { throw 'Respons upload PNG tidak memuat nama file.' }
    $results += [pscustomobject]@{ Target = 'Upload PNG valid'; Expected = '200'; Actual = '200'; Passed = $true }

    $largeFile = Join-Path $testDirectory 'large.png'
    $largeBytes = New-Object byte[] 2097153
    [IO.File]::WriteAllBytes($largeFile, $largeBytes)
    $largeUpload = & curl.exe -s -i --max-time 15 -X POST -H "Authorization: Bearer $($loginData.token)" -F "cover=@$largeFile" "$baseUrl/api/admin/upload"
    $largeUploadText = ($largeUpload | Out-String)
    if ($largeUploadText -notmatch '400') { throw "Upload file >2MB tidak ditolak 400: $largeUploadText" }
    $results += [pscustomobject]@{ Target = 'Upload file >2MB'; Expected = '400'; Actual = '400'; Passed = $true }

}
finally {
    if (($null -ne $articleId) -and ($null -ne $headers)) {
        try {
            Invoke-JsonRequest -Method 'DELETE' -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $headers | Out-Null
        }
        catch {}
    }

    if (-not [string]::IsNullOrWhiteSpace($uploadedUrl)) {
        $uploadedName = [IO.Path]::GetFileName($uploadedUrl)
        $uploadedPath = Join-Path (Join-Path $PSScriptRoot 'uploads') $uploadedName
        if (Test-Path $uploadedPath) { Remove-Item -LiteralPath $uploadedPath -Force }
    }

    if (Test-Path $testDirectory) { Remove-Item -LiteralPath $testDirectory -Recurse -Force }

    if ($null -ne $headers -and $null -ne $initialCount) {
        try {
            $finalResponse = Invoke-JsonRequest -Method 'GET' -Uri "$baseUrl/api/admin/articles" -Headers $headers
            $finalCount = @($finalResponse.Body | ConvertFrom-Json).Count
            $countPassed = $finalCount -eq $initialCount
            $results += [pscustomobject]@{ Target = 'Jumlah artikel kembali seperti awal'; Expected = $initialCount; Actual = $finalCount; Passed = $countPassed }
        }
        catch {}
    }

    if ($results.Count -gt 0) {
        Write-Output 'Ringkasan verifikasi Backend Tahap 1'
        $results | Format-Table -AutoSize Target,Expected,Actual,Passed
    }

    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    Remove-Variable plainPassword -ErrorAction SilentlyContinue
}
