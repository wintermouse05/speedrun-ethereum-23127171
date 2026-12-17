# Challenge 4 — AMM và mở rộng swap có giới hạn đầu ra

Sinh viên: **23127171**. Mã nguồn cơ sở đã được Speedrun Ethereum ACCEPTED. Phần mở rộng dùng một hợp đồng `ProtectedDEX` và route `/protected-dex` riêng. Video demo sử dụng **Hardhat cục bộ, chain ID 31337**; các thao tác trong video thực thi trên EVM, không phải hình động mô phỏng giao dịch.

## Chủ đề

Challenge 4 xây dựng một DEX trao đổi ETH với token ERC-20 BAL, đồng thời cho phép cung cấp và rút thanh khoản. Đây là AMM: người dùng giao dịch với một pool thay vì khớp lệnh mua và bán trong order book. [Đề bài chính thức](https://speedrunethereum.com/challenge/dex).

Gọi `x` là dự trữ ETH, `y` là dự trữ BAL. Đường cong cơ sở là `x * y = k`. Bỏ qua phí, đầu vào `a` làm dự trữ ETH thành `x+a`, nên lượng BAL ra là `y - xy/(x+a)`. Vì vậy, một lệnh lớn so với độ sâu pool làm giá thực thi xấu đi. Trong bài này, phí là 0,3% và công thức số nguyên là:

```text
amountOut = amountIn * 997 * reserveOut
          / (reserveIn * 1000 + amountIn * 997)
```

Phí được giữ lại trong pool, nên `k` có thể tăng qua swap; thêm và rút thanh khoản cũng làm `k` thay đổi. Không nên mô tả `k` luôn không đổi trong mọi thao tác. [Uniswap — cơ chế AMM](https://developers.uniswap.org/docs/get-started/concepts/how-uniswap-works).

LP share biểu diễn tỷ lệ sở hữu pool. Trong bản challenge, đây là mapping nội bộ, không phải một token ERC-20 LP có thể tự do chuyển nhượng. Khi nạp thanh khoản, số BAL cần nạp theo tỷ lệ dự trữ; lượng LP nhận được tỷ lệ với ETH nạp và tổng LP. Khi rút, LP bị trừ và người dùng nhận lại hai tài sản theo tỷ lệ sở hữu.

Cung cấp thanh khoản còn có rủi ro impermanent loss. Trong mô hình lý tưởng cân bằng 50/50, không tính phí, nếu tỷ lệ giá mới so với giá ban đầu là `r`, tỷ lệ giá trị LP so với giữ nguyên hai tài sản là `2*sqrt(r)/(1+r)`. Ví dụ giá thay đổi gấp đôi dẫn tới khoảng 5,72% thấp hơn việc giữ tài sản. Đây là mô hình giải thích, không phải dự báo lợi nhuận. [Uniswap — lợi nhuận và impermanent loss](https://developers.uniswap.org/docs/protocols/v2/concepts/understanding-returns).

## Vấn đề và phần mở rộng

**Price impact** là tác động do chính kích thước lệnh của người dùng lên đường cong. **Slippage** trong demo là sự thay đổi đầu ra giữa thời điểm chốt báo giá và thực thi; ví khác có thể giao dịch trước làm dự trữ thay đổi. Phí 0,3%, price impact và slippage tolerance là các đại lượng khác nhau.

Uniswap mô tả việc ràng buộc mức đầu ra xấu nhất dựa trên báo giá quan sát và mức trượt giá người dùng chấp nhận. [Uniswap — pricing và trade safety](https://developers.uniswap.org/docs/protocols/v2/concepts/pricing).

Bản mở rộng bổ sung:

- `quoteEthToToken` và `quoteTokenToEth`: đọc báo giá từ dự trữ hiện tại.
- `ethToTokenProtected(minimumOutput, deadline)` và `tokenToEthProtected(tokenInput, minimumOutput, deadline)`.
- `minimumOutput = floor(quotedOutput * (10000 - toleranceBps) / 10000)`; giao diện mặc định tolerance 0,5%.
- `DeadlineExpired` nếu `block.timestamp > deadline`; thời hạn được tính từ thời gian block, không chỉ từ đồng hồ máy người dùng.
- `InsufficientOutput` nếu đầu ra thực tế thấp hơn mức tối thiểu. EVM revert toàn bộ các thay đổi, gồm transfer token và event.
- `ZeroMinimumOutput` để tránh vô tình bỏ ràng buộc đầu ra trên các entrypoint mới.
- Event `ProtectedSwap` lưu người giao dịch, hướng swap, đầu vào, đầu ra, minimum và deadline.
- Giao diện giữ nguyên báo giá đã chốt để có thể quan sát tác động của một giao dịch cạnh tranh. Nút làm mới dự trữ không tự thay báo giá mà người dùng đã chốt.

Giao diện chạy `simulateContract` trước khi yêu cầu ký. Nếu mô phỏng báo lỗi, giao dịch chưa được gửi và không tốn gas. Nếu một giao dịch đã được gửi, rồi bị revert khi khai thác, người gửi vẫn trả gas; minimum output không hoàn lại gas.

## Phạm vi bảo vệ

Đây là hai entrypoint có bảo vệ bổ sung; các hàm kế thừa của bài gốc vẫn tồn tại để tương thích. Người dùng cần dùng route `/protected-dex` và các hàm `*Protected` để áp dụng minimum/deadline. Bản mở rộng không loại bỏ mọi MEV, không có oracle giá thị trường độc lập và không bảo đảm báo giá chốt từ một pool đã bị thao túng là giá hợp lý. Token có phí chuyển khoản hoặc cơ chế rebase không nằm trong phạm vi kiểm thử.

## Kiểm chứng và video

- 12 test gốc và 6 test mở rộng đều đạt; log thực tế ở [tests.log](../videos/challenge-4/tests.log).
- Các test mới kiểm tra hai hướng swap thành công, báo giá cũ thất bại ở hai hướng, hoàn tác số dư/allowance, deadline và minimum bằng 0.
- Trong video, một ví Hardhat thứ hai gửi giao dịch làm thay đổi dự trữ. Đây là giao dịch cạnh tranh được sắp thứ tự có chủ đích để tái hiện báo giá cũ, không phải một bot sandwich chạy trên mạng công khai.
- Cảnh deadline dùng `evm_increaseTime` và `evm_mine` của Hardhat; phụ đề ghi rõ thao tác điều khiển thời gian block.
- Video không có thuyết minh; có phụ đề tiếng Việt, file SRT và log giao dịch để kiểm tra lại.

## Chạy lại

```bash
cd challenge-4-dex
yarn install
yarn chain                       # terminal 1
yarn deploy                      # terminal 2
yarn start --webpack --port 3104  # terminal 3
# Mở http://localhost:3104/protected-dex
# Chọn ví burner cục bộ, lấy ETH bằng faucet và BAL từ deployer nếu cần.
yarn test
```

Pool mở rộng trên local được khởi tạo với 10 ETH và 100 BAL. Mã nguồn và video phải được đọc cùng nhãn mạng để phân biệt bài đã ACCEPTED trên Sepolia với phần mở rộng quay trên Hardhat.
