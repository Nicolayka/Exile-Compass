param([string]$SourcePath)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$image=[System.Drawing.Bitmap]::new($SourcePath)
$preview=$null;$graphics=$null;$memory=[System.IO.MemoryStream]::new()
try {
 $scale=[Math]::Min(1,[Math]::Min(1000/$image.Width,700/$image.Height))
 $preview=[System.Drawing.Bitmap]::new([int]($image.Width*$scale),[int]($image.Height*$scale))
 $graphics=[System.Drawing.Graphics]::FromImage($preview)
 $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
 $graphics.DrawImage($image,0,0,$preview.Width,$preview.Height)
 $preview.Save($memory,[System.Drawing.Imaging.ImageFormat]::Png)
 [Console]::WriteLine([Convert]::ToBase64String($memory.ToArray()))
} finally {if($graphics){$graphics.Dispose()};if($preview){$preview.Dispose()};$image.Dispose();$memory.Dispose()}
