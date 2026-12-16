const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.send('WISE-BOT is running ✅'));
app.listen(PORT, () => console.log('Server on ' + PORT));

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: true,
    auth: state,
    browser: ['WISE-BOT', 'Chrome', '1.0']
  });

  sock.ev.on('creds.update', saveCreds);

  if (!sock.authState.creds.registered) {
    const phone = process.env.PHONE_NUMBER;
    if (phone) {
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(phone);
          console.log('PAIRING CODE: ' + code);
        } catch (e) { console.log('Pairing error', e); }
      }, 3000);
    } else {
      console.log('Add PHONE_NUMBER env in Render e.g 2348012345678');
    }
  }

  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Closed, reconnecting:', shouldReconnect);
      if (shouldReconnect) start();
    } else if (connection === 'open') {
      console.log('WISE-BOT CONNECTED ✅');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    const jid = m.key.remoteJid;
    const cmd = text.trim().toLowerCase();
    if (cmd === '.ping' || cmd === 'ping') {
      await sock.sendMessage(jid, { text: 'Pong! WISE-BOT is alive ✅' });
    } else if (cmd === '.menu' || cmd === 'menu' || cmd === '.help') {
      await sock.sendMessage(jid, { text: '🤖 *WISE-BOT MENU*\n\n.ping - Check bot\n.menu - Show menu\n.hi - Say hello' });
    } else if (cmd === '.hi' || cmd === 'hi' || cmd === 'hello') {
      await sock.sendMessage(jid, { text: 'Hello! I am WISE-BOT 🤖 How can I help?' });
    }
  });
}
start();
