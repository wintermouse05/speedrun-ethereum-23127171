"use client";

import { useEffect, useState } from "react";
import { type Abi, formatEther, parseEther } from "viem";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import deployedContracts from "~~/contracts/deployedContracts";
import { useDeployedContractInfo, useTargetNetwork } from "~~/hooks/scaffold-eth";

type Quote = { amount: bigint; output: bigint; minimum: bigint; deadline: bigint; buy: boolean; impact: number };
type Entry = { kind: "success" | "error"; text: string; hash?: string };
const display = (v: bigint | undefined, digits = 6) => (v === undefined ? "—" : Number(formatEther(v)).toFixed(digits));

export default function ProtectedDexPage() {
  useEffect(() => {
    document.documentElement.dataset.protectedDexReady = "true";
    return () => {
      delete document.documentElement.dataset.protectedDexReady;
    };
  }, []);
  const { address } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  const rpc = usePublicClient({ chainId: targetNetwork.id });
  const { data: wallet } = useWalletClient();
  const extensionContracts = deployedContracts as unknown as Record<
    number,
    Record<string, { address: `0x${string}`; abi: Abi }>
  >;
  const dex = extensionContracts[targetNetwork.id]?.ProtectedDEX;
  const { data: token } = useDeployedContractInfo({ contractName: "Balloons" });
  const [buy, setBuy] = useState(true);
  const [amount, setAmount] = useState("0.1");
  const [tolerance, setTolerance] = useState("0.5");
  const [minutes, setMinutes] = useState("20");
  const [quote, setQuote] = useState<Quote>();
  const [reserves, setReserves] = useState<{ eth: bigint; bal: bigint; lp: bigint; personalLp: bigint }>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [liquidity, setLiquidity] = useState("0.1");
  const [lpBurn, setLpBurn] = useState("0.01");
  const [lesson, setLesson] = useState("concept");

  const refresh = async () => {
    if (!rpc || !dex || !token) throw new Error("Chưa có hợp đồng trên mạng đã chọn. Hãy chạy yarn deploy.");
    const [eth, bal, lp, personalLp] = await Promise.all([
      rpc.getBalance({ address: dex.address as `0x${string}` }),
      rpc.readContract({
        address: token.address as `0x${string}`,
        abi: token.abi,
        functionName: "balanceOf",
        args: [dex.address as `0x${string}`],
      }),
      rpc.readContract({ address: dex.address as `0x${string}`, abi: dex.abi, functionName: "totalLiquidity" }),
      address
        ? rpc.readContract({
            address: dex.address as `0x${string}`,
            abi: dex.abi,
            functionName: "getLiquidity",
            args: [address],
          })
        : Promise.resolve(0n),
    ]);
    const next = { eth, bal: BigInt(bal), lp: BigInt(lp as bigint), personalLp: BigInt(personalLp as bigint) };
    setReserves(next);
    return next;
  };

  const perform = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (error: any) {
      const reverted = error?.walk?.((cause: any) => Boolean(cause?.data?.errorName));
      const cause = reverted?.data?.errorName || error?.cause?.data?.errorName || error?.data?.errorName;
      const message = cause || error?.shortMessage || error?.message || String(error);
      setEntries(e => [{ kind: "error" as const, text: message }, ...e].slice(0, 3));
    } finally {
      setBusy(false);
    }
  };

  const snapshot = async () => {
    if (!rpc) return;
    const r = await refresh(),
      input = parseEther(amount);
    const bps = Number(tolerance) * 100;
    const life = Number(minutes);
    if (input <= 0n || !Number.isInteger(bps) || bps < 0 || bps > 5000 || !Number.isFinite(life) || life <= 0)
      throw new Error("Số lượng, trượt giá (0–50%) hoặc thời hạn không hợp lệ.");
    const x = buy ? r.eth : r.bal,
      y = buy ? r.bal : r.eth;
    if (x === 0n || y === 0n) throw new Error("Pool chưa có thanh khoản.");
    const output = (input * 997n * y) / (x * 1000n + input * 997n);
    const minimum = (output * BigInt(10000 - bps)) / 10000n;
    if (minimum === 0n) throw new Error("Số lượng quá nhỏ.");
    const block = await rpc.getBlock();
    const ideal = (Number(input) * 0.997 * Number(y)) / Number(x);
    setQuote({
      amount: input,
      output,
      minimum,
      deadline: block.timestamp + BigInt(Math.floor(life * 60)),
      buy,
      impact: (1 - Number(output) / ideal) * 100,
    });
    setEntries(e =>
      [
        {
          kind: "success" as const,
          text: "Đã chốt báo giá. Giá thay đổi sau thời điểm này sẽ được kiểm tra bằng minimum received.",
        },
        ...e,
      ].slice(0, 3),
    );
  };

  const transact = async (functionName: string, args: readonly unknown[] = [], value?: bigint) => {
    if (!rpc || !wallet || !address || !dex) throw new Error("Kết nối ví để thực hiện giao dịch.");
    if (wallet.chain.id !== targetNetwork.id) throw new Error("Ví đang ở sai mạng.");
    // Simulate first so a rejected quote does not spend gas.
    const { request } = await rpc.simulateContract({
      address: dex.address as `0x${string}`,
      abi: dex.abi,
      functionName,
      args,
      account: address,
      value,
    } as any);
    const hash = await wallet.writeContract(request as any);
    const receipt = await rpc.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("Giao dịch reverted");
    setEntries(e =>
      [
        {
          kind: "success" as const,
          text: `${functionName}: giao dịch đã xác nhận, block ${receipt.blockNumber}`,
          hash,
        },
        ...e,
      ].slice(0, 3),
    );
    await refresh();
  };

  const approve = async () => {
    if (!rpc || !wallet || !address || !token || !dex) throw new Error("Hãy kết nối ví.");
    const approved = parseEther("100");
    const { request } = await rpc.simulateContract({
      address: token.address as `0x${string}`,
      abi: token.abi,
      functionName: "approve",
      args: [dex.address as `0x${string}`, approved],
      account: address,
    });
    const hash = await wallet.writeContract(request);
    await rpc.waitForTransactionReceipt({ hash });
    setEntries(e =>
      [{ kind: "success" as const, text: "Đã approve 100 BAL cho pool mở rộng.", hash }, ...e].slice(0, 3),
    );
  };
  const sendQuote = async () => {
    if (!quote) throw new Error("Chốt báo giá trước khi gửi lệnh.");
    await transact(
      quote.buy ? "ethToTokenProtected" : "tokenToEthProtected",
      quote.buy ? [quote.minimum, quote.deadline] : [quote.amount, quote.minimum, quote.deadline],
      quote.buy ? quote.amount : undefined,
    );
  };

  return (
    <div className="protected-dex-page px-6 py-7 max-w-7xl mx-auto w-full" style={{ fontFamily: "Arial, sans-serif" }}>
      <style jsx>{`
        .protected-dex-page :global(.text-primary) {
          color: #0f766e;
        }
        .protected-dex-page :global(.btn-primary) {
          background: #0f766e;
          border-color: #0f766e;
          color: white;
        }
        .protected-dex-page :global(.text-error) {
          color: #b42318;
        }
      `}</style>
      <div className="flex justify-between items-start gap-5 mb-5">
        <div>
          <div className="text-sm font-bold text-primary tracking-widest">23127171 · CHALLENGE 04 · PHẦN MỞ RỘNG</div>
          <h1 className="text-4xl font-bold mt-2 mb-2">DEX: giao dịch có giới hạn trượt giá</h1>
          <p className="m-0 opacity-70">AMM x · y = k · phí 0,3% · minimum received · deadline</p>
        </div>
        <div className="badge badge-outline p-4">
          {targetNetwork.name} · {targetNetwork.id === 31337 ? "Blockchain cục bộ" : "Testnet"}
        </div>
      </div>
      <div className="flex gap-2 mb-5">
        {[
          ["concept", "1. Hiểu AMM"],
          ["swap", "2. Swap có bảo vệ"],
          ["liquidity", "3. Thanh khoản & LP"],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`btn ${lesson === key ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setLesson(key)}
          >
            {label}
          </button>
        ))}
        <button
          className="btn btn-outline ml-auto"
          disabled={busy}
          onClick={() =>
            perform(async () => {
              await refresh();
            })
          }
        >
          Làm mới pool
        </button>
      </div>
      {lesson === "concept" && (
        <div className="grid grid-cols-2 gap-5 mb-5">
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0">Giá được tạo từ dự trữ</h2>
            <p>Pool giữ ETH và BAL. Người mua giao dịch trực tiếp với pool, không cần khớp sổ lệnh.</p>
            <div className="text-5xl font-bold text-primary py-5 text-center">x × y = k</div>
            <div className="bg-base-200 p-4 rounded-xl font-mono text-sm">
              amountOut = 997 · amountIn · reserveOut
              <br /> / (1000 · reserveIn + 997 · amountIn)
            </div>
            <p className="mb-0 text-sm">
              Phí làm k tăng sau swap; thêm/rút thanh khoản cũng làm k thay đổi. Giao dịch lớn so với pool tạo price
              impact cao.
            </p>
          </div>
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0">Tại sao cần phần mở rộng?</h2>
            <p>Báo giá lúc xem có thể khác lúc giao dịch được đưa vào block.</p>
            <div className="border-l-4 border-primary pl-4 my-3">
              <b>Minimum received</b>
              <p className="mt-1">
                Báo giá × (1 − mức trượt giá cho phép). Hợp đồng kiểm tra đầu ra và revert toàn bộ nếu không đủ.
              </p>
            </div>
            <div className="border-l-4 border-secondary pl-4 my-3">
              <b>Deadline</b>
              <p className="mt-1">Lệnh đã hết hạn bị từ chối theo block.timestamp.</p>
            </div>
            <p className="text-sm mb-0">
              Price impact: tác động của chính lệnh lên đường cong. Slippage: chênh lệch từ báo giá đến thực thi. Đây
              không phải cơ chế loại bỏ mọi rủi ro MEV.
            </p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-4 gap-3 mb-5">
        {[
          ["Dự trữ ETH", display(reserves?.eth)],
          ["Dự trữ BAL", display(reserves?.bal)],
          ["Tổng LP", display(reserves?.lp)],
          ["LP của ví", display(reserves?.personalLp)],
        ].map(([label, value]) => (
          <div className="bg-base-100 rounded-xl p-4 border border-base-300" key={label}>
            <div className="text-sm opacity-70">{label}</div>
            <div className="font-bold text-2xl mt-1" data-testid={label}>
              {value}
            </div>
          </div>
        ))}
      </div>
      {lesson === "swap" && (
        <div className="grid grid-cols-2 gap-5 mb-5">
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0 mb-4">Đặt lệnh</h2>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Hướng swap
                <select
                  aria-label="Hướng swap"
                  className="select select-bordered w-full mt-1"
                  value={buy ? "buy" : "sell"}
                  onChange={e => {
                    setBuy(e.target.value === "buy");
                    setQuote(undefined);
                  }}
                >
                  <option value="buy">ETH → BAL</option>
                  <option value="sell">BAL → ETH</option>
                </select>
              </label>
              <label>
                Số lượng
                <input
                  aria-label="Số lượng"
                  className="input input-bordered w-full mt-1"
                  value={amount}
                  onChange={e => {
                    setAmount(e.target.value);
                    setQuote(undefined);
                  }}
                />
              </label>
              <label>
                Trượt giá tối đa (%)
                <input
                  aria-label="Trượt giá tối đa"
                  className="input input-bordered w-full mt-1"
                  value={tolerance}
                  onChange={e => {
                    setTolerance(e.target.value);
                    setQuote(undefined);
                  }}
                />
              </label>
              <label>
                Hiệu lực (phút)
                <input
                  aria-label="Hiệu lực"
                  className="input input-bordered w-full mt-1"
                  value={minutes}
                  onChange={e => {
                    setMinutes(e.target.value);
                    setQuote(undefined);
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2 mt-5">
              <button className="btn btn-outline" disabled={busy} onClick={() => perform(snapshot)}>
                Chốt báo giá
              </button>
              <button
                className="btn btn-primary"
                disabled={busy || !quote || !address}
                onClick={() => perform(sendQuote)}
              >
                Gửi lệnh đã chốt
              </button>
            </div>
            <button className="btn btn-sm btn-ghost mt-3" disabled={busy} onClick={() => perform(approve)}>
              Approve BAL
            </button>
            <p className="text-xs mb-0 opacity-70">
              Báo giá được giữ nguyên cho tới khi bạn chốt lại. Hệ thống mô phỏng trước khi ký; lệnh không hợp lệ sẽ
              không tốn gas.
            </p>
          </div>
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0 mb-4">Điều kiện đã chốt</h2>
            <dl className="space-y-4">
              <div>
                <dt className="opacity-70 text-sm">Dự kiến nhận (đã trừ phí)</dt>
                <dd className="text-3xl font-bold text-primary" data-testid="quote">
                  {quote ? `${display(quote.output)} ${quote.buy ? "BAL" : "ETH"}` : "Chưa chốt báo giá"}
                </dd>
              </div>
              <div>
                <dt className="opacity-70 text-sm">Minimum received</dt>
                <dd className="text-2xl font-bold" data-testid="minimum">
                  {quote ? display(quote.minimum) : "—"}
                </dd>
              </div>
              <div className="grid grid-cols-2">
                <div>
                  <dt className="text-sm opacity-70">Price impact (không tính phí)</dt>
                  <dd className="text-lg">{quote ? `${quote.impact.toFixed(3)}%` : "—"}</dd>
                </div>
                <div>
                  <dt className="text-sm opacity-70">Deadline (block time)</dt>
                  <dd className="text-lg">
                    {quote ? new Date(Number(quote.deadline) * 1000).toLocaleTimeString("vi-VN") : "—"}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      )}
      {lesson === "liquidity" && (
        <div className="grid grid-cols-2 gap-5 mb-5">
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0">Cung cấp thanh khoản</h2>
            <p>Nạp ETH và BAL theo tỷ lệ dự trữ. LP biểu diễn phần sở hữu pool.</p>
            <label>
              ETH muốn nạp
              <input
                aria-label="ETH muốn nạp"
                className="input input-bordered w-full my-2"
                value={liquidity}
                onChange={e => setLiquidity(e.target.value)}
              />
            </label>
            <div className="flex gap-2">
              <button className="btn btn-outline" onClick={() => perform(approve)} disabled={busy}>
                Approve BAL
              </button>
              <button
                className="btn btn-primary"
                onClick={() => perform(() => transact("deposit", [], parseEther(liquidity)))}
                disabled={busy}
              >
                Nạp thanh khoản
              </button>
            </div>
          </div>
          <div className="card bg-base-100 shadow p-6">
            <h2 className="text-2xl font-bold m-0">Rút phần sở hữu</h2>
            <p>Đốt LP để nhận lại ETH và BAL theo phần sở hữu ở thời điểm rút.</p>
            <label>
              LP muốn rút
              <input
                aria-label="LP muốn rút"
                className="input input-bordered w-full my-2"
                value={lpBurn}
                onChange={e => setLpBurn(e.target.value)}
              />
            </label>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => perform(() => transact("withdraw", [parseEther(lpBurn)]))}
            >
              Rút thanh khoản
            </button>
          </div>
        </div>
      )}
      <div className="card bg-base-100 border border-base-300 p-5">
        <div className="flex justify-between">
          <h2 className="text-xl font-bold m-0">Nhật ký thao tác thực tế</h2>
          <span className="text-sm opacity-60">{busy ? "Đang xử lý…" : "Sẵn sàng"}</span>
        </div>
        <div className="space-y-2 mt-3" aria-live="polite">
          {entries.length === 0 && (
            <p className="opacity-60 m-0">Kết nối ví, làm mới pool và chốt báo giá để bắt đầu.</p>
          )}
          {entries.map((entry, index) => (
            <div
              className={`rounded-lg px-4 py-2 text-sm ${entry.kind === "error" ? "bg-error/15 text-error" : "bg-success/10"}`}
              key={index}
            >
              <b>{entry.kind === "error" ? "TỪ CHỐI" : "THÀNH CÔNG"}</b> · {entry.text}
              {entry.hash && <div className="font-mono text-xs opacity-60 mt-1 break-all">{entry.hash}</div>}
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs opacity-50 mt-3 mb-0">
        Ví: <span data-testid="wallet-address">{address || "chưa kết nối"}</span> · ProtectedDEX:{" "}
        {dex?.address || "chưa triển khai trên mạng này"} · Hợp đồng mở rộng riêng · Demo không dùng tài sản mạng chính
      </p>
    </div>
  );
}
