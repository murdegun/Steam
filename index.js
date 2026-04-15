const SteamUser = require('steam-user');
const { Telegraf } = require('telegraf');
const fs = require('fs');
const http = require('http');

// --- НАСТРОЙКИ ---
const token = 'ТВОЙ_ТОКЕН_ТЕЛЕГРАМ';
const adminId = 12345678; // Узнай свой ID через @userinfobot
const gamesToPlay = [730, 570, 440, 304050, 252490, 230410, 550, 1085660]; 
const dbFile = './accounts.json';

const bot = new Telegraf(token);
let sessions = {}; // Здесь храним активных клиентов Steam

// Хелпер для сохранения/загрузки базы
const loadDB = () => fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile)) : [];
const saveDB = (data) => fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));

// Функция запуска накрутки
function startBoosting(username, password) {
    if (sessions[username]) return; // Если уже крутится

    const client = new SteamUser();
    client.logOn({ accountName: username, password: password });

    client.on('loggedOn', () => {
        console.log(`[${username}] В сети`);
        client.setPersona(SteamUser.EPersonaState.Online);
        client.gamesPlayed(gamesToPlay);
        sessions[username] = { client, startTime: Date.now() };
    });

    client.on('error', (err) => {
        console.error(`[${username}] Ошибка: ${err.message}`);
        delete sessions[username];
    });
}

// Автозапуск при старте сервера
const db = loadDB();
db.forEach(acc => startBoosting(acc.user, acc.pass));

// Команды бота
bot.command('status', (ctx) => {
    if (ctx.from.id !== adminId) return;
    let msg = '📊 Активные сессии:\n';
    const active = Object.keys(sessions);
    if (active.length === 0) return ctx.reply('Нет запущенных аккаунтов.');
    
    active.forEach(user => {
        const hours = ((Date.now() - sessions[user].startTime) / 3600000).toFixed(1);
        msg += `🔹 ${user}: ${hours} ч.\n`;
    });
    ctx.reply(msg);
});

bot.on('text', (ctx) => {
    if (ctx.from.id !== adminId) return;
    const parts = ctx.message.text.split(':');
    
    if (parts.length >= 2) {
        const [user, pass] = parts;
        const currentDB = loadDB();
        if (!currentDB.find(a => a.user === user)) {
            currentDB.push({ user, pass });
            saveDB(currentDB);
            startBoosting(user, pass);
            ctx.reply(`✅ Аккаунт ${user} добавлен в базу и запущен.`);
        } else {
            ctx.reply('⚠️ Этот аккаунт уже есть в базе.');
        }
    }
});

// Простейший веб-сервер для Render
http.createServer((req, res) => res.end('Steam Booster is Running')).listen(process.env.PORT || 3000);

bot.launch();
console.log('Бот и сервер запущены...');
