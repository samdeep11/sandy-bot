const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const app = express();
app.use(express.json());

const TELEGRAM_TOKEN = process.env.BOT_TOKEN;
const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;

let users = {};
if(fs.existsSync('users.json')){ users = JSON.parse(fs.readFileSync('users.json')); }
function saveUsers(){ fs.writeFileSync('users.json', JSON.stringify(users)); }

let trading = {};
let openTrades = {};
let chatIds = {};

async function sendTelegram(chatId, text){
  if(!chatId || !TELEGRAM_TOKEN) return;
  try{
    await fetch(`${TELEGRAM_API}/sendMessage`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text})});
  }catch(e){ console.log("Telegram Error:", e.message); }
}

async function binanceCall(user, method, path, params=""){
  const ts = Date.now();
  const query = params ? `${params}&timestamp=${ts}` : `timestamp=${ts}`;
  const sign = crypto.createHmac('sha256', user.secretKey).update(query).digest('hex');
  const res = await fetch(`https://api.binance.com/api/v3${path}?${query}&signature=${sign}`, {method, headers:{'X-MBX-APIKEY':user.apiKey}});
  return await res.json();
}

async function getBalance(user){
  let d = await binanceCall(user,'GET','/account');
  let u = d.balances?.find(b=>b.asset==='USDT');
  return u ? parseFloat(u.free) : 0;
}

async function scanAllCoins(){
  const r = await fetch('https://api.binance.com/api/v3/ticker/24hr');
  const d = await r.json();
  let best = d.filter(c=>c.symbol.endsWith('USDT') && parseFloat(c.priceChangePercent)>3 && parseFloat(c.quoteVolume)>5000000 && !c.symbol.includes('UP') && !c.symbol.includes('DOWN'));
  best.sort((a,b)=>parseFloat(b.priceChangePercent)-parseFloat(a.priceChangePercent));
  return best.slice(0,5);
}

app.post('/telegram-webhook', async (req,res)=>{
  const msg = req.body.message; if(!msg) return res.send("ok");
  const chatId = msg.chat.id; const text = msg.text||"";
  const email = Object.keys(users)[0];
  if(chatId) chatIds[email] = chatId;

  if(text==='/start') await sendTelegram(chatId,"🤖 SANDY 100% ON Hai King!\n\n/balance - Paisa check\n/trade - Trading chalu\n/stop - Band\n/status - Kya chal raha hai");
  if(text==='/balance'){
    if(!users[email]) return await sendTelegram(chatId,"Pehle API daalo King");
    let bal = await getBalance(users[email]);
    await sendTelegram(chatId,`💰 Balance: ${bal} USDT`);
  }
  if(text==='/trade'){ await sendTelegram(chatId,"🔥 Trading Chalu..."); fetch(`http://localhost:10000/api/start`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})}); }
  if(text==='/stop'){ trading[email]=false; await sendTelegram(chatId,"🛑 SANDY STOP"); }
  if(text==='/status'){ await sendTelegram(chatId,`📊 ${trading[email]?"LIVE 🟢":"STOPPED 🔴"}\nTrade: ${openTrades[email]?Object.keys(openTrades[email]).length:0}`); }
  res.send("ok");
});

app.post('/api/save-key',(req,res)=>{
  const {email,apiKey,secretKey,chatId}=req.body;
  users[email]={apiKey,secretKey}; if(chatId) chatIds[email]=chatId; saveUsers();
  res.json({success:true,msg:"API 100% Save ✅"});
});

app.post('/api/start', async (req,res)=>{
  const {email}=req.body; if(!users[email]) return res.json({success:false,msg:"Pehle API daalo"});
  trading[email]=true; if(!openTrades[email]) openTrades[email]={};
  await sendTelegram(chatIds[email],"🚀 SANDY 100% REAL LIVE!");
  res.json({success:true,msg:"LIVE"});
  while(trading[email]){
    try{
      let user=users[email]; let bal=await getBalance(user);
      for(let s in openTrades[email]){
        let tr=openTrades[email][s];
        let t=await (await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${s}`)).json();
        let cur=parseFloat(t.price); let pct=((cur-tr.buyPrice)/tr.buyPrice)*100;
        if(pct>=2 || pct<=-1){
          await binanceCall(user,'POST','/order',`symbol=${s}&side=SELL&type=MARKET&quantity=${tr.qty}`);
          await sendTelegram(chatIds[email],`✅ SELL: ${s} Profit: ${pct.toFixed(2)}%`);
          delete openTrades[email][s];
        }
      }
      if(bal>11 && Object.keys(openTrades[email]).length<3){
        let top=await scanAllCoins(); let target=top[0];
        if(target && !openTrades[email][target.symbol]){
          let price=parseFloat(target.lastPrice); let qty=(10/price).toFixed(5);
          let buy=await binanceCall(user,'POST','/order',`symbol=${target.symbol}&side=BUY&type=MARKET&quantity=${qty}`);
          if(buy.orderId){ openTrades[email][target.symbol]={qty,buyPrice:price}; await sendTelegram(chatIds[email],`🟢 BUY: ${target.symbol} Price: ${price}`); }
        }
      }
      await new Promise(r=>setTimeout(r,30000));
    }catch(e){ console.log(e.message); await new Promise(r=>setTimeout(r,10000)); }
  }
});

app.post('/api/stop',(req,res)=>{ trading[req.body.email]=false; res.json({success:true,msg:"STOP"}); });
app.get('/',(req,res)=>res.send("SANDY PURANA WALA 100% COMPLETE HAI"));
const PORT = process.env.PORT || 10000;
app.listen(PORT,()=>console.log("SANDY 100% Chal Raha"));