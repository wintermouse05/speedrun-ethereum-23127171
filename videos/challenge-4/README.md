# 23127171 — Video demo mở rộng Challenge 4

[Video MP4](23127171_challenge4_demo.mp4) · [Phụ đề tiếng Việt](23127171_challenge4_vi.srt) · [Tìm hiểu chủ đề và phần mở rộng](../../docs/challenge-4-extension.md)

**Thông số:** 4 phút 50 giây · 1920×1080 · 25 fps · MP4/H.264 · không có audio.

Video quay thao tác trên trình duyệt với hợp đồng EVM chạy trên **Hardhat local, chain ID 31337**. Không có lời thuyết minh hoặc nhạc nền. Phụ đề tiếng Việt được ghép trực tiếp vào hình và có file SRT riêng. Phần này mở rộng bài DEX đã được chấp nhận trên Sepolia; hợp đồng mới là `ProtectedDEX`.

Nội dung:

1. Giải thích pool, đường cong `x*y=k`, phí 0,3% và price impact.
2. Chốt báo giá, minimum received và deadline; swap ETH → BAL thành công.
3. Ví thứ hai giao dịch làm thay đổi dự trữ; lệnh dùng báo giá cũ bị `InsufficientOutput`.
4. Chốt lại và swap thành công; dùng Hardhat tăng thời gian để minh họa `DeadlineExpired`.
5. Approve và swap BAL → ETH; nạp/rút thanh khoản.
6. Kết quả 18/18 test, phạm vi bảo vệ và giới hạn.

Các cảnh báo lỗi trên UI là kết quả `simulateContract`, được từ chối trước khi ký. Chúng không phải giao dịch thất bại đã mất gas. Các giao dịch thành công được ghi lại trong [demo-transactions.json](demo-transactions.json). Danh sách cảnh và mốc phụ đề: [chapters.json](chapters.json).

## Chạy lại và quay lại

Ở repo root, cài Playwright và FFmpeg cho bản quay tự động:

```bash
npm install --prefix .tools/browser playwright
node .tools/browser/node_modules/playwright/cli.js install ffmpeg
python3 -m venv .tools/media-env
.tools/media-env/bin/pip install imageio-ffmpeg
```

Khởi chạy blockchain, deploy và frontend theo hướng dẫn trong [tài liệu nghiên cứu](../../docs/challenge-4-extension.md). Bản quay dùng Google Chrome tại `/usr/bin/google-chrome`, tạo ví burner tạm thời, cấp test ETH/BAL rồi thực thi thao tác trên UI. Script tạo snapshot trước khi chạy và khôi phục trạng thái blockchain khi kết thúc.

```bash
node scripts/record-challenge-4.cjs          # thử toàn bộ thao tác
node scripts/record-challenge-4.cjs --record # quay màn hình với thời gian đọc phụ đề
.tools/media-env/bin/python scripts/export-challenge-4-video.py
```

Script quay không dùng private key hoặc tài khoản ví thật. Chỉ chạy với Hardhat tại `127.0.0.1:8545`. Không gửi tiền mainnet vào các địa chỉ local.
