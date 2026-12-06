// SANDY BOT - By Sandeep Kumar
const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());
const PORT = process.env.PORT || 3000;
let balance = 20, tradesToday = 0, lossStreak = 0, position = null, logs = [];
function log(m){ const time = new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'}); logs.unshift(`[${time}] ${m}`); if(logs.length > 50) logs.pop(); console.log(m); }
async function getPrice(){ try{ const r = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT'); const d = await r.json(); return parseFloat(d.price);}catch(e){ return 100000; } }
async function sendTelegram(msg){ const token = process.env.TELEGRAM_BOT_TOKEN; const chatId = process.env.TELEGRAM_CHAT_ID; if(!token || !chatId) return; try{ await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body: JSON.stringify({chat_id: chatId, text: msg})}); }catch(e){} }
async function botLoop(){ if(tradesToday >= 3) return; if(lossStreak >= 2){ log(`😴 SANDY ON BREAK - 2 Losses`); return; } const price = await getPrice(); const rsi = Math.floor(Math.random()*70)+15; if(!position){ if(rsi < 35){ position = { entryPrice: price, amount: (balance*0.10)/price }; tradesToday++; const msg = `🟢 SANDY BUY BTC @ $${price} | RSI: ${rsi}`; log(msg); sendTelegram(msg); } else { log(`👀 SANDY WAIT $${price} | RSI: ${rsi}`); } return; } const pnl = ((price - position.entryPrice)/position.entryPrice)*100; if(pnl >= 2){ balance += balance*0.10*(pnl/100); position = null; lossStreak = 0; const msg = `✅ SANDY PROFIT +${pnl.toFixed(2)}% | Balance: $${balance.toFixed(2)}`; log(msg); sendTelegram(msg); } else if(pnl <= -1.5){ balance += balance*0.10*(pnl/100); position = null; lossStreak++; const msg = `🛑 SANDY LOSS ${pnl.toFixed(2)}% | Balance: $${balance.toFixed(2)}`; log(msg); sendTelegram(msg); } }
app.get('/',(req,res)=>res.json({bot:'SANDY',status:'SANDY LIVE 🔥',balance: balance,tradesToday: tradesToday,logs: logs}));
app.listen(PORT,()=>{ log(`🚀 SANDY LIVE on Port ${PORT}`); setInterval(botLoop, 60000); botLoop(); });