# Bot-dis
## Chế độ D — Slash, B. và kênh nhạc

Node 22.22.0, `npm ci`, `npm test`, `npm start`. Giữ `DISCORD_TOKEN` trong môi trường. Bật Message Content Intent và cấp `applications.commands`. Khi đăng nhập, bot đồng bộ các lệnh toàn cục của ứng dụng (chỉ dùng trong server). Không chạy hai phiên bản cùng token đồng thời.

- `/play` hoặc `B.p` nhận tên bài / link. `/soundcloud` tương ứng `B.sc`.
- Music Admin dùng `/setup` chọn kênh văn bản dành riêng cho nhạc. Bot cần View Channel, Send Messages, Embed Links. Người đang ở voice có thể gửi tên bài hoặc URL trong kênh này. Tin nhắn thường ở đó cũng được coi là yêu cầu nhạc.
- `/settings` xem trạng thái, dùng `requests`, `prefix`, `slash` để bật/tắt. `/settings` và `/setup` vẫn hoạt động khi tắt slash. Phải giữ ít nhất một trong slash hoặc prefix.
- Cấu hình theo server lưu tại `.music-settings.json` hoặc `MUSIC_SETTINGS_PATH`. Render Free có thể mất file này khi restart/redeploy. Không commit file cấu hình.

### Luna Compact & Stability
- `B.panel on` (Music Admin, khi dừng nhạc) tạo bảng tái sử dụng trong kênh hiện tại. Chỉ yêu cầu phát tại cùng kênh mới sử dụng bảng này. `B.panel off` xóa bảng. Cần quyền xem, gửi tin, nhúng liên kết và đọc lịch sử. Không tự ghim tin nhắn. Neon lưu ID trong `luna_music`.
- Bảng cập nhật khoảng 3 giây/lần, giảm còn 9 giây/lần trong lúc quá tải. Giới hạn trích xuất 20 giây cho từng lượt của plugin, không phải toàn bộ lệnh. Tạm ngưng lấy stream qua plugin YouTube 30 giây khi nó trả lỗi 403/429 hoặc hết hạn.
