// 在 Windows Release 构建中隐藏黑色控制台窗口，仅显示独立桌面窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    dailyhub_lib::run();
}
