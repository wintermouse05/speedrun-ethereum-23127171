const{chromium}=require('../.tools/browser/node_modules/playwright');const fs=require('fs');const path=require('path');
process.chdir(path.resolve(__dirname,'..'));
(async()=>{
 const {JsonRpcProvider,Contract,parseEther}=await import('../challenge-4-dex/packages/hardhat/node_modules/ethers/lib.esm/index.js');
 const rpc=new JsonRpcProvider('http://127.0.0.1:8545');const accounts=await rpc.send('eth_accounts',[]);const snapshot=await rpc.send('evm_snapshot',[]);
 const deployment=JSON.parse(fs.readFileSync('challenge-4-dex/packages/hardhat/deployments/default/ProtectedDEX.json'));
 const actor=new Contract(deployment.address,deployment.abi,await rpc.getSigner(1));
 const recording=process.argv.includes('--record');
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const context=await b.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',...(recording?{recordVideo:{dir:'.tools/raw-video',size:{width:1920,height:1080}}}:{})});
 await context.addInitScript(()=>{localStorage.setItem('theme','light');
  document.addEventListener('DOMContentLoaded',()=>{
   const cursor=document.createElement('div');cursor.style.cssText='position:fixed;width:22px;height:22px;border:3px solid #f97316;background:#f9731633;border-radius:50%;pointer-events:none;z-index:2147483647;transform:translate(-50%,-50%);left:-50px;top:-50px';document.body.append(cursor);
   document.addEventListener('mousemove',e=>{cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px'});
   document.addEventListener('click',()=>cursor.animate([{scale:1},{scale:1.8,opacity:.4},{scale:1}],{duration:500}));
  });});
 const p=await context.newPage();p.setDefaultTimeout(30000);const failures=[];p.on('pageerror',e=>{failures.push(e.message);console.log('PAGEERROR',e.stack||e.message)});
 const start=Date.now();const cues=[];const ledger=[];const wait=ms=>p.waitForTimeout(ms);
 async function cue(text,seconds=12){const t=(Date.now()-start)/1000;cues.push({start:t,end:t+(recording?seconds:0.1),text});console.log('CUE',t.toFixed(1),text);if(recording)await wait(seconds*1000);}
 async function click(name){await p.getByRole('button',{name,exact:true}).click();await p.getByText('Đang xử lý…',{exact:true}).waitFor({state:'hidden'});await wait(200);}
 async function refresh(){await click('Làm mới pool');await wait(500);}
 async function success(name){await p.getByText(new RegExp(`${name}: giao dịch đã xác nhận`)).first().waitFor();await wait(350);const block=await rpc.getBlock('latest',true);ledger.push({action:name,blockNumber:block.number,transactions:block.transactions});}
 try{
  await p.goto('http://localhost:3104/protected-dex',{waitUntil:'domcontentloaded',timeout:120000});await p.locator('html[data-protected-dex-ready="true"]').waitFor({timeout:120000});await wait(1200);
  const connect=p.getByRole('button',{name:/Connect Wallet/i}).first();if(await connect.count()){await connect.click();await p.getByRole('button',{name:'Burner Wallet',exact:true}).click();}
  await p.getByTestId('wallet-address').filter({hasText:/0x[0-9a-fA-F]{40}/}).waitFor();
  const userAddress=await p.getByTestId('wallet-address').innerText();
  await rpc.send('hardhat_setBalance',[userAddress,'0x'+parseEther('20').toString(16)]);
  const td=JSON.parse(fs.readFileSync('challenge-4-dex/packages/hardhat/deployments/default/Balloons.json'));
  const seedToken=new Contract(td.address,td.abi,await rpc.getSigner(0));const seed=await seedToken.transfer(userAddress,parseEther('50'));await seed.wait();
  ledger.push({action:'Seed disposable local burner wallet with 20 test ETH and 50 BAL',account:userAddress,tokenTransfer:seed.hash});
  await wait(1500);await refresh();await p.screenshot({path:'.tools/protected-ui.png'});
  await cue('Challenge 4: xây dựng DEX theo mô hình AMM.\nVideo demo phần mở rộng của sinh viên 23127171; chạy trên Hardhat cục bộ.',16);
  await cue('Pool giữ hai tài sản ETH và BAL. Giá được xác định từ dự trữ,\nkhông cần sổ lệnh mua và bán tập trung.',16);
  await cue('Công thức x × y = k mô tả đường cong AMM.\nPhí 0,3% được giữ trong pool; vì vậy k có thể tăng sau swap.',16);
  await click('2. Swap có bảo vệ');await cue('Phần mở rộng thêm minimum received và deadline.\nPrice impact của chính lệnh khác với slippage giữa báo giá và thực thi.',15);
  await click('Chốt báo giá');await cue('Với 0,1 ETH và tolerance 0,5%, giao diện chốt đầu ra dự kiến,\nmức nhận tối thiểu và thời hạn dựa trên thời gian block.',16);
  await click('Gửi lệnh đã chốt');await success('ethToTokenProtected');await cue('Swap ETH → BAL thành công. Dự trữ thay đổi và hash giao dịch xuất hiện.\nĐây là giao dịch thực trên EVM Hardhat, không dùng tài sản mạng chính.',16);
  await p.getByLabel('Số lượng',{exact:true}).fill('1');await click('Chốt báo giá');await cue('Tăng kích thước lệnh lên 1 ETH làm price impact tăng.\nPool càng nhỏ so với lệnh thì mức tác động giá càng lớn.',15);
  await p.getByLabel('Số lượng',{exact:true}).fill('0.1');await click('Chốt báo giá');
  const quoteBefore=await p.getByTestId('minimum').innerText();
  const movement=await actor.ethToToken({value:parseEther('2')});const moveReceipt=await movement.wait();ledger.push({action:'competing wallet buys with 2 ETH',hash:movement.hash,blockNumber:moveReceipt.blockNumber});await refresh();
  if(await p.getByTestId('minimum').innerText()!==quoteBefore)throw Error('Quote changed unexpectedly');
  await cue('Một ví thứ hai vừa swap 2 ETH, làm thay đổi dự trữ.\nBáo giá đã chốt của ví thứ nhất được giữ nguyên để kiểm tra bảo vệ.',16);
  await click('Gửi lệnh đã chốt');await p.getByText(/InsufficientOutput/).first().waitFor();await cue('Lệnh bị từ chối: InsufficientOutput. Đầu ra hiện tại thấp hơn minimum.\nMô phỏng trước khi ký nên lệnh này chưa gửi và không tốn gas.',18);
  await click('Chốt báo giá');await click('Gửi lệnh đã chốt');await success('ethToTokenProtected');await cue('Chốt lại theo dự trữ mới và gửi lệnh: swap thành công.\nMinimum output giới hạn mức xấu đi so với báo giá người dùng chấp nhận.',15);
  await p.getByLabel('Hiệu lực',{exact:true}).fill('0.05');await click('Chốt báo giá');await cue('Tiếp theo thử thời hạn 0,05 phút, tương đương 3 giây.\nDemo tăng thời gian block bằng công cụ evm_increaseTime của Hardhat.',12);
  await rpc.send('evm_increaseTime',[10]);await rpc.send('evm_mine',[]);await click('Gửi lệnh đã chốt');await p.getByText(/DeadlineExpired/).first().waitFor();await cue('DeadlineExpired: block.timestamp đã vượt thời hạn đã chốt.\nMột lệnh cũ không được thực thi sau deadline.',15);
  await p.getByLabel('Hiệu lực',{exact:true}).fill('20');await p.getByLabel('Hướng swap',{exact:true}).selectOption('sell');await p.getByLabel('Số lượng',{exact:true}).fill('1');await click('Approve BAL');await p.getByText('Đã approve 100 BAL cho pool mở rộng.').first().waitFor();await click('Chốt báo giá');await click('Gửi lệnh đã chốt');await success('tokenToEthProtected');await cue('Hướng BAL → ETH cần approve trước, sau đó chốt báo giá và swap.\nCả hai hướng đều dùng minimum output và deadline.',18);
  await click('3. Thanh khoản & LP');await click('Nạp thanh khoản');await success('deposit');await cue('Nạp 0,1 ETH cùng lượng BAL theo tỷ lệ pool để nhận thêm LP.\nLP trong challenge là phần sở hữu được lưu bằng mapping.',16);
  await click('Rút thanh khoản');await success('withdraw');await cue('Rút 0,01 LP để nhận lại ETH và BAL theo phần sở hữu.\nCung cấp thanh khoản vẫn có rủi ro impermanent loss.',16);
  await p.screenshot({path:'.tools/protected-final-ui.png'});
  await p.goto('file://'+path.resolve('videos/challenge-4/test-evidence.html'),{waitUntil:'load'});
  await cue('18/18 test đạt: 12 test gốc và 6 test mới.\nTest xác nhận rollback số dư và allowance khi đầu ra không đạt yêu cầu.',17);
  await p.locator('#limits').scrollIntoViewIfNeeded();await cue('Giới hạn: các hàm cũ vẫn tồn tại; cần dùng entrypoint Protected.\nMinimum và deadline không loại bỏ mọi MEV hay thay thế oracle giá thị trường.',18);
  await cue('Mã nguồn, nghiên cứu, log kiểm thử và file phụ đề được lưu cùng repo.\nKết thúc demo mở rộng Challenge 4 — 23127171.',10);
  fs.writeFileSync('videos/challenge-4/demo-transactions.json',JSON.stringify({network:'Hardhat local',chainId:31337,account:ledger[0]?.account,contract:deployment.address,actions:ledger,pageErrors:failures},null,2));
  fs.writeFileSync('.tools/demo-cues.json',JSON.stringify(cues,null,2));console.log('SUCCESS',recording?'recorded':'dry run',failures);
 }finally{
  const video=p.video();await context.close();if(video)console.log('VIDEO',await video.path());await b.close();await rpc.send('evm_revert',[snapshot]);
 }
})().catch(e=>{console.error(e);process.exit(1)});
