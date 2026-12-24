# Cửa sổ có logo của file gửi lời PowerPoint (Daniel chốt 24/12, thay cửa sổ đen): chỉ để người ngồi laptop biết đã nối máy
# người vận hành chưa, PowerPoint đang chiếu slide nào, người vận hành đang lấy lời hay slide. Không có nút chọn lời / slide.
# Server ghép file này vào Live-PowerPoint.cmd (server/src/lib/lyricsSender.ts). Cửa sổ chạy ở luồng riêng, đọc $S (bảng dùng
# chung) mỗi 0,2 giây; phần gửi (gui-loi-bai-hat.ps1) chỉ ghi vào $S nên gửi chậm thì cửa sổ vẫn không đứng.
$WindowXaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Trình chiếu PowerPoint" Width="500" SizeToContent="Height" WindowStyle="None" ResizeMode="CanMinimize" AllowsTransparency="True"
        Background="Transparent" WindowStartupLocation="CenterScreen" FontFamily="Segoe UI" UseLayoutRounding="True">
  <Window.Resources>
    <Style TargetType="Button">
      <Setter Property="FontSize" Value="15"/><Setter Property="FontWeight" Value="SemiBold"/><Setter Property="Foreground" Value="#18181B"/>
      <Setter Property="Background" Value="#F4F4F5"/><Setter Property="Margin" Value="5,0"/><Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template"><Setter.Value><ControlTemplate TargetType="Button">
        <Border x:Name="Khung" Background="{TemplateBinding Background}" CornerRadius="8" Padding="18,11" BorderThickness="2" BorderBrush="Transparent">
          <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
        </Border>
        <ControlTemplate.Triggers>
          <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Khung" Property="Opacity" Value="0.85"/></Trigger>
          <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Khung" Property="BorderBrush" Value="#F9A825"/></Trigger>
        </ControlTemplate.Triggers>
      </ControlTemplate></Setter.Value></Setter>
    </Style>
  </Window.Resources>
  <Border Margin="14" Background="White" CornerRadius="16" BorderBrush="#E4E4E7" BorderThickness="1">
    <Border.Effect><DropShadowEffect BlurRadius="20" ShadowDepth="3" Opacity="0.25"/></Border.Effect>
    <StackPanel Margin="32,26,32,26">
      <Image x:Name="Logo" Height="70"/>
      <TextBlock Text="Trình chiếu PowerPoint" FontSize="24" FontWeight="Bold" Foreground="#18181B" TextAlignment="Center" Margin="0,10,0,0"/>
      <StackPanel x:Name="TrangThai" Margin="0,18,0,0">
        <TextBlock x:Name="May" FontSize="17" FontWeight="SemiBold" TextWrapping="Wrap"/>
        <TextBlock x:Name="GoiY" FontSize="14" Foreground="#52525B" TextWrapping="Wrap" Margin="26,3,0,0"/>
        <TextBlock x:Name="Ppt" FontSize="17" FontWeight="SemiBold" TextWrapping="Wrap" Margin="0,12,0,0"/>
        <TextBlock x:Name="Chu" FontSize="14" Foreground="#52525B" TextWrapping="Wrap" MaxHeight="40" TextTrimming="CharacterEllipsis" Margin="26,3,0,0"/>
        <Border x:Name="KhungLay" Background="#F4F4F5" CornerRadius="8" Padding="14,10" Margin="0,16,0,0">
          <StackPanel>
            <TextBlock x:Name="Lay" FontSize="15" Foreground="#18181B" TextWrapping="Wrap"/>
            <TextBlock x:Name="LenHinh" Text="ĐANG LÊN HÌNH" FontSize="14" FontWeight="Bold" Foreground="#C62828" Margin="0,3,0,0"/>
          </StackPanel>
        </Border>
      </StackPanel>
      <StackPanel x:Name="KhungPin" Margin="0,18,0,0" Visibility="Collapsed">
        <TextBlock Text="Nhập mã PIN điều khiển (hỏi anh Daniel)" FontSize="16" Foreground="#18181B" TextAlignment="Center"/>
        <PasswordBox x:Name="Pin" FontSize="24" MaxLength="8" Width="190" Padding="6,5" HorizontalContentAlignment="Center" Margin="0,10,0,0"/>
        <TextBlock x:Name="LoiPin" FontSize="14" Foreground="#C62828" TextAlignment="Center" TextWrapping="Wrap" Margin="0,8,0,0"/>
        <Button x:Name="Vao" Content="Vào" Background="#18181B" Foreground="White" HorizontalAlignment="Center" Margin="0,10,0,0" IsDefault="True"/>
      </StackPanel>
      <TextBlock x:Name="Hoi" Text="Trình chiếu đang lên hình. Ngừng gửi thì lời và slide trên TV sẽ mất." FontSize="15" Foreground="#C62828"
                 TextAlignment="Center" TextWrapping="Wrap" Margin="0,18,0,0" Visibility="Collapsed"/>
      <StackPanel Orientation="Horizontal" HorizontalAlignment="Center" Margin="0,20,0,0">
        <Button x:Name="ThuNho" Content="Thu nhỏ"/>
        <Button x:Name="Ngung" Content="Ngừng gửi"/>
      </StackPanel>
    </StackPanel>
  </Border>
</Window>
'@

$WindowScript = {
    param($S, [string]$XamlText, $ShowEvent)
    $Green = '#15803D'; $Red = '#C62828'; $Faint = '#71717A'
    $useText = @{ none = 'Người vận hành chưa chọn máy này lên hình.'; off = 'Người vận hành đang tắt trình chiếu.'
        lyrics = 'Người vận hành đang lấy: Lời bài hát'; window = 'Người vận hành đang lấy: Slide ở cửa sổ nhỏ'
        full = 'Người vận hành đang lấy: Slide toàn màn hình'; hdmi = 'Người vận hành đang lấy hình qua dây HDMI.' }

    function Set-Row($Block, [string]$Text, [string]$Color) { $Block.Text = $Text; $Block.Foreground = $Color }
    function Show-If($Element, [bool]$On) { $Element.Visibility = if ($On) { 'Visible' } else { 'Collapsed' } }
    function Stop-Asking { $S.Asking = $false; $ui.ThuNho.Content = 'Thu nhỏ'; $ui.Ngung.Content = 'Ngừng gửi'; Show-If $ui.Hoi $false }

    function Update-Window {
        if ($S.Logo -and -not $ui.Logo.Source) {
            $image = New-Object Windows.Media.Imaging.BitmapImage
            $image.BeginInit(); $image.UriSource = New-Object Uri $S.Logo; $image.CacheOption = 'OnLoad'; $image.EndInit()
            $ui.Logo.Source = $image; $window.Icon = $image
        }
        $askPin = $S.Phase -eq 'pin'
        if ($askPin -and $ui.KhungPin.Visibility -ne 'Visible') { Show-If $ui.KhungPin $true; $ui.Pin.Clear(); [void]$ui.Pin.Focus() }
        if (-not $askPin) { Show-If $ui.KhungPin $false }
        Show-If $ui.TrangThai (-not $askPin)
        $ui.LoiPin.Text = $S.PinProblem
        $on = $S.Phase -eq 'chay'
        if ($on) { Set-Row $ui.May ([string][char]0x2713 + '  Đã kết nối máy người vận hành') $Green }
        elseif ($S.Phase -eq 'mat') { Set-Row $ui.May ([string][char]0x2715 + '  Mất kết nối, đang tự nối lại…') $Red }
        else { Set-Row $ui.May ([string][char]0x25CB + '  Đang kết nối máy người vận hành…') $Faint }
        $ui.GoiY.Text = if ($on) { '' } else { $S.Hint }
        Show-If $ui.GoiY ($ui.GoiY.Text -ne '')
        if ($S.Ppt -eq 'chieu') { Set-Row $ui.Ppt ([string][char]0x2713 + "  PowerPoint đang chiếu slide $($S.Index)/$($S.Total)") $Green }
        elseif ($S.Ppt -eq 'mo') { Set-Row $ui.Ppt ([string][char]0x25CB + '  PowerPoint chưa trình chiếu. Bấm F5 để chiếu.') $Faint }
        else { Set-Row $ui.Ppt ([string][char]0x25CB + '  PowerPoint chưa mở. Mở file bài hát rồi bấm F5.') $Faint }
        $ui.Chu.Text = if ($S.Ppt -eq 'chieu') { $S.Text } else { '' }
        Show-If $ui.Chu ($ui.Chu.Text -ne '')
        Show-If $ui.KhungLay ($on -and $S.Use)
        $ui.Lay.Text = if ($S.Use) { $useText[[string]$S.Use] } else { '' }
        Show-If $ui.LenHinh ([bool]$S.Showing)
        if ($S.Asking -and -not $S.Showing) { Stop-Asking } # người vận hành vừa tắt: không còn gì để cảnh báo
        # Bấm đúp file lần nữa khi đang chạy: đưa cửa sổ này lên, không mở thêm.
        if ($ShowEvent -and $ShowEvent.WaitOne(0)) { $window.WindowState = 'Normal'; [void]$window.Activate() }
    }

    # Bấm Ngừng gửi / Alt+F4: phần gửi báo máy live ẩn lời rồi tự thoát; quá 3 giây (đang kẹt mạng) thì thoát luôn.
    function Stop-Sending {
        $S.Stop = $true
        $window.Hide()
        $quit = New-Object Windows.Threading.DispatcherTimer
        $quit.Interval = [TimeSpan]::FromSeconds(3)
        $quit.Add_Tick({ [Environment]::Exit(0) })
        $quit.Start()
    }

    try {
        Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
        [xml]$xaml = $XamlText
        $window = [Windows.Markup.XamlReader]::Load((New-Object Xml.XmlNodeReader $xaml))
        $ui = @{}
        foreach ($name in 'Logo', 'TrangThai', 'May', 'GoiY', 'Ppt', 'Chu', 'KhungLay', 'Lay', 'LenHinh', 'KhungPin', 'Pin', 'LoiPin', 'Vao', 'Hoi', 'ThuNho', 'Ngung') {
            $ui[$name] = $window.FindName($name)
        }
        $ui.Vao.Add_Click({
                if ($ui.Pin.Password -match '^\d{4,8}$') { $S.PinProblem = ''; $S.Pin = $ui.Pin.Password; $ui.Pin.Clear() }
                else { $S.PinProblem = 'Mã PIN gồm 4 đến 8 chữ số.' }
            })
        $ui.ThuNho.Add_Click({ if ($S.Asking) { Stop-Asking } else { $window.WindowState = 'Minimized' } })
        $ui.Ngung.Add_Click({
                if ($S.Asking -or -not $S.Showing) { Stop-Sending; return }
                $S.Asking = $true; $ui.ThuNho.Content = 'Không, gửi tiếp'; $ui.Ngung.Content = 'Vẫn ngừng'; Show-If $ui.Hoi $true
            })
        $window.Add_MouseLeftButtonDown({ $window.DragMove() })
        $window.Add_Closing({ $_.Cancel = $true; Stop-Sending })
        $timer = New-Object Windows.Threading.DispatcherTimer
        $timer.Interval = [TimeSpan]::FromMilliseconds(200)
        $timer.Add_Tick({ try { Update-Window } catch { $S.Error = $_.Exception.Message } })
        Update-Window
        $timer.Start()
        $window.Add_ContentRendered({ $S.Ready = $true })
        $window.Show()
        [Windows.Threading.Dispatcher]::Run()
    } catch { $S.Error = $_.Exception.Message }
}

# Mở cửa sổ ở luồng riêng. Trả $false nếu máy không vẽ được (thiếu .NET…): nơi gọi quay về cửa sổ đen như trước.
function Start-SenderWindow($Shared, $ShowEvent) {
    $runspace = [runspacefactory]::CreateRunspace()
    $runspace.ApartmentState = 'STA'; $runspace.ThreadOptions = 'ReuseThread'
    $runspace.Open()
    $shell = [powershell]::Create()
    $shell.Runspace = $runspace
    [void]$shell.AddScript($WindowScript.ToString()).AddArgument($Shared).AddArgument($WindowXaml).AddArgument($ShowEvent)
    $Shared.Shell = $shell
    [void]$shell.BeginInvoke()
    $deadline = (Get-Date).AddSeconds(20)
    while (-not $Shared.Ready -and -not $Shared.Error -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 100 }
    return [bool]$Shared.Ready
}
