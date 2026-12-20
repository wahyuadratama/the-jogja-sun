$ErrorActionPreference = 'Stop'

$baseUrl = 'http://localhost:4000'
$adminHeaders = $null
$editorHeaders = $null
$articleId = $null
$videoId = $null
$categoryId = $null
$editorId = $null
$initialCount = $null
$passwordPointer = [IntPtr]::Zero
$editorPasswordPointer = [IntPtr]::Zero
$initialCountKnown = $false
$results = @()

function Invoke-JsonRequest {
    param([string]$Method,[string]$Uri,[hashtable]$Headers,$Body)
    $parameters = @{ Method=$Method; Uri=$Uri; UseBasicParsing=$true; TimeoutSec=15 }
    if ($null -ne $Headers) { $parameters.Headers=$Headers }
    if ($null -ne $Body) { $parameters.ContentType='application/json'; $parameters.Body=($Body|ConvertTo-Json -Depth 10 -Compress) }
    try {
        $response=Invoke-WebRequest @parameters
        return [pscustomobject]@{ Status=[int]$response.StatusCode; Body=[string]$response.Content }
    } catch {
        $status=[int]$_.Exception.Response.StatusCode
        $raw=$_.ErrorDetails.Message
        if([string]::IsNullOrWhiteSpace($raw)){ $raw=$_.Exception.Message }
        return [pscustomobject]@{ Status=$status; Body=$raw }
    }
}

function Require-Status {
    param([string]$Name,[object]$Response,[int]$Expected)
    $passed=([int]$Response.Status -eq $Expected)
    $script:results += [pscustomobject]@{ Target=$Name; Expected=$Expected; Actual=[int]$Response.Status; Passed=$passed }
    if(-not $passed){ throw "$Name gagal: status $($Response.Status), body $($Response.Body)" }
}

function Get-JwtClaimNames {
    param([string]$Token)
    try {
        $parts = $Token.Split('.')
        if ($parts.Count -lt 2) { return @() }
        $payload = $parts[1].Replace('-', '+').Replace('_', '/')
        switch ($payload.Length % 4) {
            2 { $payload += '==' }
            3 { $payload += '=' }
        }
        $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))
        return @((ConvertFrom-Json $json).PSObject.Properties.Name)
    }
    catch {
        return @()
    }
}

try {
    $email=Read-Host 'Email admin'
    $secure=Read-Host 'Password admin' -AsSecureString
    $passwordPointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $adminPassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)

    $login=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/login" -Body @{email=$email.Trim();password=$adminPassword}
    Require-Status 'Login admin' $login 200
    $loginData=$login.Body|ConvertFrom-Json
    $loginFields=@($loginData.PSObject.Properties.Name)
    $tokenPresent=$loginFields -contains 'token' -and
        $null -ne $loginData.token -and
        -not [string]::IsNullOrWhiteSpace([string]$loginData.token)
    if (-not $tokenPresent) {
        throw "Login response tidak berisi token. Field tersedia: $($loginFields -join ', '); token ada: false."
    }
    $adminToken=[string]$loginData.token
    $claimNames=Get-JwtClaimNames -Token $adminToken
    Write-Output "Login response fields: $($loginFields -join ', ')"
    Write-Output "Token ada: true; panjang: $($adminToken.Length); skema header: Bearer; nama claim: $($claimNames -join ', ')"
    $adminHeaders=@{Authorization="Bearer $adminToken"}

    $initial=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/articles" -Headers $adminHeaders
    Require-Status 'Membaca jumlah artikel awal' $initial 200
    $initialCount=@(($initial.Body|ConvertFrom-Json).data).Count
    $initialCountKnown=$true

    $me=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/me" -Headers $adminHeaders
    Require-Status 'GET me admin' $me 200
    $meData=$me.Body|ConvertFrom-Json
    if($meData.role -ne 'admin'){throw 'Peran admin tidak benar'}
    $results += [pscustomobject]@{Target='Peran admin';Expected='admin';Actual=$meData.role;Passed=$true}

    $editorEmail='editor-tahap2a-' + [guid]::NewGuid().ToString('N') + '@example.invalid'
    $editorSecure=Read-Host 'Password editor tes' -AsSecureString
    $editorPasswordPointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($editorSecure)
    $editorPassword=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($editorPasswordPointer)

    $createEditor=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/users" -Headers $adminHeaders -Body @{
        email=$editorEmail;password=$editorPassword;role='editor';display_name='Editor Tes Tahap 2A'
    }
    Require-Status 'Admin membuat editor tes' $createEditor 201
    $editorId=[int](($createEditor.Body|ConvertFrom-Json).id)

    $editorLogin=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/login" -Body @{email=$editorEmail;password=$editorPassword}
    Require-Status 'Login editor tes' $editorLogin 200
    $editorToken=(($editorLogin.Body|ConvertFrom-Json).token)
    $editorHeaders=@{Authorization="Bearer $editorToken"}

    $editorMe=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/me" -Headers $editorHeaders
    Require-Status 'GET me editor' $editorMe 200
    $editorMeData=$editorMe.Body|ConvertFrom-Json
    if($editorMeData.role -ne 'editor'){throw 'Peran editor tidak benar'}
    $results += [pscustomobject]@{Target='Peran editor';Expected='editor';Actual=$editorMeData.role;Passed=$true}

    $editorUsers=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/users" -Headers $editorHeaders
    Require-Status 'Editor akses users' $editorUsers 403

    $createCategoryForbidden=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/categories" -Headers $editorHeaders -Body @{name='Kategori Tes Editor';slug='kategori-tes-editor'}
    Require-Status 'Editor membuat kategori' $createCategoryForbidden 403

    $categorySlug='kategori-tes-2a-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    $createCategory=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/categories" -Headers $adminHeaders -Body @{
        name='Kategori Tes Backend 2A';slug=$categorySlug;sort_order=500;is_active=$true
    }
    Require-Status 'Admin membuat kategori tes' $createCategory 201
    $categoryId=[int](($createCategory.Body|ConvertFrom-Json).id)

    $uniqueTitle='JudulUnikBackend2A-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    $draft=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/articles" -Headers $editorHeaders -Body @{
        title=$uniqueTitle;excerpt='Ringkasan tes Backend Tahap 2A';content='Konten tes yang dibersihkan';
        category_id=$categoryId;status='draft';content_type='article'
    }
    Require-Status 'Editor membuat artikel draft' $draft 201
    $articleId=[int](($draft.Body|ConvertFrom-Json).id)

    $publicDraft=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/articles?q=$uniqueTitle"
    Require-Status 'Draft tidak ditemukan publik' $publicDraft 200
    $draftData=($publicDraft.Body|ConvertFrom-Json).data
    if(@($draftData).Count -ne 0){throw 'Artikel draft tes muncul pada pencarian publik'}
    $results += [pscustomobject]@{Target='Draft tidak di publik/pencarian';Expected='Tidak ada';Actual='Tidak ada';Passed=$true}

    $publish=Invoke-JsonRequest -Method PUT -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $editorHeaders -Body @{status='published'}
    Require-Status 'Editor publish artikel tes' $publish 200
    $publicArticle=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/articles?q=$uniqueTitle&category=$categorySlug"
    Require-Status 'Pencarian publik artikel' $publicArticle 200
    if(@(($publicArticle.Body|ConvertFrom-Json).data).Count -lt 1){throw 'Artikel tes tidak ditemukan pencarian publik'}
    $results += [pscustomobject]@{Target='Artikel published ditemukan';Expected='>=1';Actual='>=1';Passed=$true}

    $youtubeUrl='https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    $videoTitle='VideoTesBackend2A-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    $video=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/articles" -Headers $editorHeaders -Body @{
        title=$videoTitle;excerpt='Ringkasan video tes';content='Konten video tes';
        category_id=$categoryId;status='published';content_type='video';video_source_type='embed';video_url=$youtubeUrl
    }
    Require-Status 'Editor membuat video embed' $video 201
    $videoId=[int](($video.Body|ConvertFrom-Json).id)

    $iframe=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/articles" -Headers $editorHeaders -Body @{
        title='IframeTes';category_id=$categoryId;content_type='video';video_source_type='embed';video_url='<iframe src="https://youtu.be/dQw4w9WgXcQ"></iframe>'
    }
    Require-Status 'Iframe YouTube ditolak' $iframe 400
    $foreign=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/articles" -Headers $editorHeaders -Body @{
        title='VimeoTes';category_id=$categoryId;content_type='video';video_source_type='embed';video_url='https://vimeo.com/123'
    }
    Require-Status 'Provider lain ditolak' $foreign 400

    $videoPublic=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/articles?content_type=video&q=$videoTitle"
    Require-Status 'Video published publik' $videoPublic 200
    $videoData=@(($videoPublic.Body|ConvertFrom-Json).data)
    if($videoData.Count -lt 1){throw 'Video tes tidak ditemukan publik'}
    $results += [pscustomobject]@{Target='Video published ditemukan';Expected='>=1';Actual='>=1';Passed=$true}

    $deletePublished=Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $editorHeaders
    Require-Status 'Editor tidak hapus published milik sendiri' $deletePublished 403
    $adminDelete=Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $adminHeaders
    Require-Status 'Admin hapus artikel tes' $adminDelete 200
    $articleId=$null

    $adminDeleteVideo=Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$videoId" -Headers $adminHeaders
    Require-Status 'Admin hapus video tes' $adminDeleteVideo 200
    $videoId=$null

    $publicPage=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/articles?page=1&limit=20"
    Require-Status 'Pagination publik envelope' $publicPage 200
    $adminPage=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/articles?page=1&limit=20" -Headers $adminHeaders
    Require-Status 'Pagination admin envelope' $adminPage 200

    $disable=Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/users/$editorId" -Headers $adminHeaders
    Require-Status 'Admin menonaktifkan editor tes' $disable 200
    $editorRelogin=Invoke-JsonRequest -Method POST -Uri "$baseUrl/api/admin/login" -Body @{email=$editorEmail;password=$editorPassword}
    Require-Status 'Login editor dinonaktifkan' $editorRelogin 401
}
finally {
    if($null-ne$articleId -and $null-ne$adminHeaders){Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$articleId" -Headers $adminHeaders|Out-Null}
    if($null-ne$videoId -and $null-ne$adminHeaders){Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/articles/$videoId" -Headers $adminHeaders|Out-Null}
    if($null-ne$categoryId -and $null-ne$adminHeaders){Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/categories/$categoryId" -Headers $adminHeaders|Out-Null}
    if($null-ne$editorId -and $null-ne$adminHeaders){Invoke-JsonRequest -Method DELETE -Uri "$baseUrl/api/admin/users/$editorId" -Headers $adminHeaders|Out-Null}

    if ($initialCountKnown -and $null -ne $adminHeaders) {
        $final=Invoke-JsonRequest -Method GET -Uri "$baseUrl/api/admin/articles" -Headers $adminHeaders
        if ($final.Status -eq 200) {
            $finalData=($final.Body|ConvertFrom-Json)
            if ($null -ne $finalData.pagination -and $null -ne $finalData.data) {
                $finalCount=@($finalData.data).Count
                $countPassed=($finalCount -eq $initialCount)
                $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected=$initialCount;Actual=$finalCount;Passed=$countPassed}
            } else {
                $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected=$initialCount;Actual='Unknown (invalid response envelope)';Passed=$false}
            }
        } else {
            $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected=$initialCount;Actual="Unknown (HTTP $($final.Status))";Passed=$false}
        }
    } else {
        $results += [pscustomobject]@{Target='Jumlah artikel kembali seperti awal';Expected='Unknown (initial count unavailable)';Actual='Unknown (initial count unavailable)';Passed=$false}
    }

    if($results.Count){$results|Format-Table -AutoSize}
    if($passwordPointer -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)}
    if($editorPasswordPointer -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($editorPasswordPointer)}
    Remove-Variable adminPassword,editorPassword -ErrorAction SilentlyContinue
}
