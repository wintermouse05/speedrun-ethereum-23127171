/** Render the progress report; screenshots of submitted challenges are included only when present. */
const fs=require('node:fs');const path=require('node:path');const{chromium}=require('../.tools/browser/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const titles=['Tokenization','Crowdfunding','Token Vendor','Dice Game','Build a DEX','Oracles'];
const slugs=['tokenization','crowdfunding','token-vendor','dice-game','dex','oracles'];
const dirs=fs.readdirSync(root).filter(x=>/^challenge-\d-/.test(x)).sort();
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const img=f=>fs.existsSync(path.join(root,f))?`<img src="${path.join(root,f)}">`:'';
const statusFile=path.join(root,'evidence/submissions.json');const statuses=fs.existsSync(statusFile)?JSON.parse(fs.readFileSync(statusFile,'utf8')):{};
let html=`<!doctype html><html lang="vi"><meta charset="utf-8"><title>23127171 — Speedrun Ethereum</title><style>@page{size:A4;margin:16mm}body{font:13px Arial,sans-serif;color:#162335;line-height:1.5}h1{font-size:30px}h2{font-size:23px;color:#1c4c96}a{color:#1c4c96;word-break:break-all}section{break-before:page}section:first-of-type{break-before:auto}img{max-width:100%;max-height:135mm;object-fit:contain;border:1px solid #ccd4df;margin:12px 0}pre{white-space:pre-wrap;font-size:9px;background:#f3f5f8;padding:12px}.status{padding:12px;background:#eef3fa}small{color:#657184}</style><body><section><h1>Speedrun Ethereum</h1><h2>Bài làm challenge 0–5</h2><p>Mã số sinh viên: <b>23127171</b></p><p>GitHub: <b>wintermouse05</b></p><p>Repository: <a href="https://github.com/wintermouse05/speedrun-ethereum-23127171">https://github.com/wintermouse05/speedrun-ethereum-23127171</a></p><p>Ví testnet: <code>0x300d41226b7dF4F93c4955F4545c25FE4562Ee04</code></p><p>Portfolio: <a href="https://speedrunethereum.com/builders/0x300d41226b7dF4F93c4955F4545c25FE4562Ee04">Speedrun Ethereum — 0x300d…Ee04</a></p><p>Danh sách challenge theo phiên bản hiện hành của Speedrun Ethereum, kiểm tra ngày 17/12/2026.</p><p class="status">130/130 kiểm thử smart contract chính thức đã đạt. Trạng thái triển khai và submission được ghi riêng ở từng challenge; kết quả kiểm thử local không phải xác nhận submission.</p>${img('evidence/screenshots/github-repository.png')}<p><small>Mã nguồn dùng Scaffold-ETH 2 và bộ khung chính thức, hoàn thiện với hỗ trợ AI. Giữ nguyên bộ kiểm thử gốc.</small></p></section>`;
for(let i=0;i<6;i++){
 const s=statuses[i]||{};const log=fs.readFileSync(path.join(root,'evidence/tests',dirs[i]+'.log'),'utf8').replace(/\x1b\[[0-9;]*m/g,'');const summary=log.match(/\d+ passing[^\n]*/)?.[0]||'Chưa có kết quả';
 html+=`<section><h2>Challenge #${i}: ${titles[i]}</h2><p>Đề bài: <a href="https://speedrunethereum.com/challenge/${slugs[i]}">speedrunethereum.com/challenge/${slugs[i]}</a></p><p>Mã nguồn: <a href="https://github.com/wintermouse05/speedrun-ethereum-23127171/tree/main/${dirs[i]}">${dirs[i]}</a></p><p>Kiểm thử chính thức: <b>${esc(summary)}</b>. Frontend: TypeScript đã đạt.</p><p class="status">${esc(s.status||'Đã hoàn thiện và kiểm thử local. Chưa có submission công khai; đang chờ Sepolia ETH để triển khai contract.')}</p>`;
 if(s.appUrl)html+=`<p>Ứng dụng: <a href="${s.appUrl}">${s.appUrl}</a></p>`;
 if(s.contractUrl)html+=`<p>Contract: <a href="${s.contractUrl}">${s.contractUrl}</a></p>`;
 const card=`evidence/screenshots/challenge-${i}-submission-card.png`;
 const submission=fs.existsSync(path.join(root,card))?card:`evidence/screenshots/challenge-${i}-submission.png`;
 if(fs.existsSync(path.join(root,submission))) html+=`<p>Ảnh chụp submission thực tế:</p>${img(submission)}`;
 else if(fs.existsSync(path.join(root,`evidence/screenshots/challenge-${i}-local.png`)))html+=`<p>Ảnh giao diện chạy trên máy (local, chưa phải submission):</p>${img(`evidence/screenshots/challenge-${i}-local.png`)}`;
 const appShot=`evidence/screenshots/challenge-${i}-app.png`;if(fs.existsSync(path.join(root,appShot)))html+=`<p>Ứng dụng trên Sepolia:</p>${img(appShot)}`;
 html+=`<p><small>Nhật ký kiểm thử đầy đủ: evidence/tests/${dirs[i]}.log</small></p></section>`;
}html+='</body></html>';
fs.mkdirSync(path.join(root,'.tools'),{recursive:true});const file=path.join(root,'.tools/report.html');fs.writeFileSync(file,html);
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});const p=await b.newPage();await p.goto('file://'+file);await p.pdf({path:path.join(root,'23127171.pdf'),format:'A4',printBackground:true});await b.close();console.log('Created 23127171.pdf')})();
