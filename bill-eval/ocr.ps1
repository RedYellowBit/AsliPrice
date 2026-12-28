param([switch]$Fresh,[switch]$Comparison,[switch]$Shop)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } | Select-Object -First 1
function Wait-OcrOperation($op,$type) {
 $task = $asTask.MakeGenericMethod($type).Invoke($null,@($op))
 $task.GetAwaiter().GetResult()
}
$engine = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]::TryCreateFromUserProfileLanguages()
$ids = if($Shop){0,1} elseif($Comparison){1..10} elseif($Fresh){12,15,'market','provisions','repair','kirana'} else {1,3,6,9,14}
foreach ($i in $ids) {
 $id = "{0:D2}" -f [int]($i -as [int])
 $path=if($Shop){(Resolve-Path ".local/shop-run/$i.jpg").Path}elseif($Comparison){(Resolve-Path "bill-eval/comparison/blind/$id.png").Path}else{(Resolve-Path ".local/c$i.png").Path}
 $watch=[Diagnostics.Stopwatch]::StartNew()
 $file=Wait-OcrOperation ([Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
 $stream=Wait-OcrOperation ($file.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime])
 $decoder=Wait-OcrOperation ([Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
 $bitmap=Wait-OcrOperation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime])
 $result=Wait-OcrOperation ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime])
 $watch.Stop()
 if($Shop){
  $json=@{text=$result.Text;ms=$watch.ElapsedMilliseconds;language=$engine.RecognizerLanguage.LanguageTag}|ConvertTo-Json
  [IO.File]::WriteAllText("$PWD/.local/shop-run/windows$i.json",$json)
 }elseif($Comparison){
  $json=@{text=$result.Text;ms=$watch.ElapsedMilliseconds;language=$engine.RecognizerLanguage.LanguageTag}|ConvertTo-Json
  [IO.File]::WriteAllText("$PWD/bill-eval/comparison/windows/$id.json",$json)
 }else{
  $result.Text
  Set-Content ".local/c$i.txt" $result.Text -Encoding UTF8
 }
 $stream.Dispose()
}
