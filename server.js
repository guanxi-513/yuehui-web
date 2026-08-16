/* ================================================================
 * 情侣邀约网页 - Node.js 极简后端服务
 * ================================================================
 * 功能：
 *   1. 托管前端静态文件（index.html / style.css / app.js）
 *   2. 监听 3000 端口，提供 POST /submit 接口
 *   3. 控制台打印所有访客提交记录
 *   4. 将记录追加保存到本地 records.txt 方便查看
 *
 * 📢 Cpolar 内网穿透使用提示：
 *    1. 先启动本服务：node server.js
 *    2. 打开 Cpolar，映射本地 3000 端口（例如 cpolar http 3000）
 *    3. Cpolar 会生成一个公网地址，如 https://abc123.cpolar.top
 *    4. 把 app.js 文件中的 API_URL 改成：
 *       "https://abc123.cpolar.top/submit"
 *    5. 女友用手机访问 Cpolar 公网地址即可（注意是 https）
 * ================================================================ */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const RECORD_FILE = path.join(__dirname, "records.txt");

/* ---------- MIME类型 ---------- */
const MIME = {
    ".html": "text/html; charset=utf-8",
    ".css":  "text/css; charset=utf-8",
    ".js":   "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".ico":  "image/x-icon"
};

/* ---------- 格式化当前时间 ---------- */
function now() {
    return new Date().toLocaleString("zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
}

/* ---------- 保存记录到 txt 文件 ---------- */
function saveRecord(record) {
    const isAccept = record.status === "accept";
    const line =
        "----------------------------------------\n" +
        `[服务器接收时间] ${now()}\n` +
        `  结果:      ${isAccept ? "✅ 同意赴约" : "❌ 拒绝 (累计5次不同意)"}\n` +
        `  约会项目:  ${record.dateType || "(空 - 拒绝)"}\n` +
        `  选择时间:  ${record.selectTime || "(空 - 拒绝)"}\n` +
        `  浏览器时间: ${record.visitTime}\n`;

    // 异步追加写入，避免阻塞
    fs.appendFile(RECORD_FILE, line, "utf-8", (err) => {
        if (err) console.error("⚠️ 保存记录失败:", err.message);
    });
}

/* ---------- 解析请求体 ---------- */
function readBody(req) {
    return new Promise((resolve, reject) => {
        let chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
            try {
                const raw = Buffer.concat(chunks).toString("utf-8");
                resolve(raw ? JSON.parse(raw) : {});
            } catch (e) {
                reject(e);
            }
        });
        req.on("error", reject);
    });
}

/* ---------- 读取静态文件 ---------- */
function serveStatic(req, res) {
    let urlPath = req.url.split("?")[0];
    if (urlPath === "/") urlPath = "/index.html";

    const filePath = path.join(__dirname, urlPath);

    // 安全检查：防止路径穿越
    if (!filePath.startsWith(__dirname)) {
        res.writeHead(403); res.end("Forbidden"); return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("404 Not Found: " + urlPath);
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        res.end(data);
    });
}

/* ---------- 创建 HTTP 服务 ---------- */
const server = http.createServer(async (req, res) => {
    // 统一处理跨域（Cpolar 映射后域不同，必须允许）
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    // 预检请求
    if (req.method === "OPTIONS") {
        res.writeHead(204); res.end(); return;
    }

    // -------- POST /submit：接收访客提交 --------
    if (req.method === "POST" && req.url.split("?")[0] === "/submit") {
        try {
            const body = await readBody(req);

            // 1. 控制台漂亮地打印
            console.log("\n💌 💕 ============== 新的访客记录 ============== 💕 💌");
            console.log(`⏰ 服务器接收时间:  ${now()}`);
            const accept = body.status === "accept";
            console.log(`📌 结果:            ${accept
                ? "✅ 宝贝同意赴约啦！！"
                : "❌ 被宝贝拒绝 5 次 T_T"}`);
            console.log(`🎀 选择的约会项目:  ${body.dateType || "(空 - 拒绝)"}`);
            console.log(`🕐 选择的时间:      ${body.selectTime || "(空 - 拒绝)"}`);
            console.log(`📱 浏览器本地时间:  ${body.visitTime}`);
            console.log("========================================================\n");

            // 2. 保存到本地 txt
            saveRecord(body);

            // 3. 响应前端
            res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ ok: true, msg: "记录成功" }));
        } catch (err) {
            console.error("⚠️ 解析请求体失败:", err.message);
            res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ ok: false, msg: "请求数据格式错误" }));
        }
        return;
    }

    // -------- 其他 GET 请求：返回静态文件 --------
    if (req.method === "GET") {
        serveStatic(req, res);
        return;
    }

    // 其他情况 404
    res.writeHead(404); res.end("Not Found");
});

/* ---------- 启动服务 ---------- */
server.listen(PORT, () => {
    const sep = "=".repeat(50);
    console.log(`\n${sep}`);
    console.log("  🍔💕 情侣邀约服务启动成功啦 💕🍟");
    console.log(`${sep}`);
    console.log(`  本机访问:    http://localhost:${PORT}`);
    console.log(`  同WiFi手机:  http://<你的电脑局域网IP>:${PORT}`);
    console.log(`  记录文件:    ${RECORD_FILE}`);
    console.log(`${sep}`);
    console.log("  📢 使用 Cpolar 映射到公网时：");
    console.log("     1) 新开终端执行:  cpolar http 3000");
    console.log("     2) 复制 Cpolar 给的 https 公网地址");
    console.log("     3) 修改 app.js 中 API_URL 为：");
    console.log('        "https://<cpolar地址>/submit"');
    console.log("     4) 女友手机打开 https 公网地址即可~");
    console.log(`${sep}\n`);
});
