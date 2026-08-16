/* ================================================================
 * 情侣邀约网页 - 前端交互脚本
 * ================================================================
 * 📢 重要提示（使用Cpolar内网穿透时）：
 *    如果使用 Cpolar 将本地服务映射到公网，
 *    请把下方 API_URL 替换为 Cpolar 生成的公网地址 + /submit
 *    例如：const API_URL = "https://xxxxx.cpolar.top/submit";
 *    本地运行时保持默认的 localhost:3000 即可
 * ================================================================ */

// ========== 接口地址（Cpolar穿透时改这里！） ==========
const API_URL = "http://localhost:3000/submit";
// ========================================================

// 不同意按钮点击次数
let refuseCount = 0;
// 最多点击多少次不同意触发拒绝页
const MAX_REFUSE = 5;
// 当前选中的时间
let selectedTime = "";

/* ---------- 页面元素引用 ---------- */
const pages = {
    home: document.getElementById("page-home"),
    time: document.getElementById("page-time"),
    refuse: document.getElementById("page-refuse")
};

const btnAgree = document.getElementById("btn-agree");
const btnRefuse = document.getElementById("btn-refuse");
const refuseHint = document.getElementById("refuse-hint");
const btnConfirmTime = document.getElementById("btn-confirm-time");
const selectedTimeEl = document.getElementById("selected-time");
const quickBtns = document.querySelectorAll(".quick-btn");
const datePicker = document.getElementById("date-picker");
const timePicker = document.getElementById("time-picker");

/* ---------- 初始化：爱心飘落动画 ---------- */
function initFallingHearts() {
    const container = document.getElementById("hearts-container");
    const heartEmojis = ["❤️", "💖", "💕", "💗", "💓", "💝", "🌸"];

    // 每 600ms 生成一颗爱心
    setInterval(() => {
        const heart = document.createElement("span");
        heart.className = "falling-heart";
        heart.textContent = heartEmojis[Math.floor(Math.random() * heartEmojis.length)];

        // 随机水平位置
        heart.style.left = Math.random() * 100 + "%";
        // 随机大小
        const size = 14 + Math.random() * 22;
        heart.style.fontSize = size + "px";
        // 随机下落时长 4s ~ 8s
        const duration = 4 + Math.random() * 4;
        heart.style.animationDuration = duration + "s";
        // 随机透明度
        heart.style.opacity = 0.5 + Math.random() * 0.5;

        container.appendChild(heart);

        // 动画结束后移除DOM，避免内存泄漏
        setTimeout(() => heart.remove(), duration * 1000 + 200);
    }, 600);
}

/* ---------- 页面切换（淡入淡出） ---------- */
function switchPage(pageName) {
    // 先移除所有 active
    Object.values(pages).forEach(p => p.classList.remove("active"));

    // 控制不同意按钮的显示：仅首页显示
    if (pageName === "home") {
        document.body.classList.add("show-refuse-btn");
        // 回首页时把瞬移的按钮重置到初始位置
        resetRefuseButtonPosition();
    } else {
        document.body.classList.remove("show-refuse-btn");
    }

    // 延迟一下再加回来，制造过渡效果
    setTimeout(() => {
        pages[pageName].classList.add("active");
        // 滚动到顶部
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
}

/* ---------- 重置不同意按钮到初始位置（取消飞行模式，回到卡片内部原位） ---------- */
function resetRefuseButtonPosition() {
    btnRefuse.classList.remove("moving", "is-flying");
    // 清除所有内联定位样式，回归 CSS 默认（absolute 在卡片内 top:90px）
    btnRefuse.style.top = "";
    btnRefuse.style.left = "";
    btnRefuse.style.right = "";
    btnRefuse.style.bottom = "";
    btnRefuse.style.width = "";
}

/* ---------- 提交数据到后端 ---------- */
async function submitResult(status, timeValue = "") {
    const payload = {
        status: status,                 // accept 或 refuse
        selectTime: timeValue,          // 选中时间，拒绝时为空
        visitTime: new Date().toLocaleString("zh-CN", {   // 浏览器当前时间
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        })
    };

    console.log("[提交数据]", payload);

    try {
        await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    } catch (err) {
        // 即使提交失败也不影响页面逻辑（本地file://打开时会失败，属于正常）
        console.warn("[提交失败，不影响页面展示]", err);
    }
}

/* ---------- 不同意按钮：全屏随机瞬移 ---------- */
function moveRefuseButton() {
    // 第一次点击：进入"飞行模式"，从卡片内切换到 fixed 全屏定位
    if (!btnRefuse.classList.contains("is-flying")) {
        btnRefuse.classList.add("is-flying");
    }

    const vw = window.innerWidth;       // 视口宽
    const vh = window.innerHeight;      // 视口高

    // 按钮尺寸：视口宽度 - 左右各 16px 边距（大屏上限 448px）
    const btnW = Math.min(vw - 32, 448);
    const btnH = btnRefuse.offsetHeight || 64;

    // ===== 安全边距（重点：防止飞到浏览器地址栏/工具栏背后看不见）=====
    const SAFE_TOP = 90;     // 顶部至少留 90px（状态栏+地址栏）
    const SAFE_BOTTOM = 100; // 底部至少留 100px（键盘区/底部工具栏/iPhone home条）
    const SAFE_SIDE = 12;    // 左右各 12px，不贴边

    // 允许的 top / left 范围
    const minTop = SAFE_TOP;
    const maxTop  = Math.max(minTop + 10, vh - btnH - SAFE_BOTTOM);
    const minLeft = SAFE_SIDE;
    const maxLeft = Math.max(minLeft + 10, vw - btnW - SAFE_SIDE);

    // ===== 计算同意按钮的矩形，瞬移要避开（防止重叠找不到）=====
    const agreeRect = btnAgree.getBoundingClientRect();
    const AVOID_MARGIN = 16; // 和同意按钮至少保持 16px 距离

    function overlapsAgree(top, left) {
        // 不同意按钮矩形（视口坐标系）
        const rBtm = top + btnH;
        const rRight = left + btnW;
        // 同意按钮矩形，外扩 AVOID_MARGIN
        const aTop   = agreeRect.top - AVOID_MARGIN;
        const aBtm   = agreeRect.bottom + AVOID_MARGIN;
        const aLeft  = agreeRect.left - AVOID_MARGIN;
        const aRight = agreeRect.right + AVOID_MARGIN;
        // 矩形相交检测
        return !(rBtm < aTop || top > aBtm || (left + btnW) < aLeft || left > aRight);
    }

    // ===== 随机新位置，最多重试 8 次，保证不与同意按钮重叠 =====
    let newTop, newLeft;
    let tries = 0;
    do {
        newTop  = minTop  + Math.random() * (maxTop  - minTop);
        newLeft = minLeft + Math.random() * (maxLeft - minLeft);
        tries++;
    } while (tries < 8 && overlapsAgree(newTop, newLeft));

    // 启用过渡动画
    btnRefuse.classList.add("moving");

    // fixed 定位：top + left + width
    btnRefuse.style.top    = newTop  + "px";
    btnRefuse.style.left   = newLeft + "px";
    btnRefuse.style.right  = "auto";
    btnRefuse.style.bottom = "auto";
    btnRefuse.style.width  = btnW    + "px";

    setTimeout(() => btnRefuse.classList.remove("moving"), 320);
}

/* ---------- 首页：同意按钮 ---------- */
btnAgree.addEventListener("click", () => {
    // 按钮缩放反馈
    btnAgree.style.transform = "scale(0.9)";
    setTimeout(() => {
        btnAgree.style.transform = "";
        switchPage("time");
    }, 150);
});

/* ---------- 首页：不同意按钮 ---------- */
btnRefuse.addEventListener("click", (e) => {
    e.preventDefault();
    refuseCount++;

    // 更新提示
    const remain = MAX_REFUSE - refuseCount;
    if (remain > 0) {
        const tips = [
            `哼！就差 ${remain} 次机会啦~`,
            `被抓啦 😜 再点 ${remain} 次就真拒绝咯`,
            `哎呀~宝贝点了我 ${refuseCount} 次了`,
            `哈哈我闪！还剩 ${remain} 次哦 💨`,
            `宝贝别闹啦~ 💕 还能点 ${remain} 次`
        ];
        refuseHint.textContent = tips[Math.min(refuseCount - 1, tips.length - 1)];
        // 重新触发淡入动画
        refuseHint.style.animation = "none";
        void refuseHint.offsetWidth;
        refuseHint.style.animation = "";
    }

    if (refuseCount >= MAX_REFUSE) {
        // 达到上限，跳转拒绝页并提交
        setTimeout(() => {
            switchPage("refuse");
            submitResult("refuse", "");
        }, 200);
    } else {
        // 否则瞬移
        moveRefuseButton();
    }
});

/* ---------- 时间页：快捷选项 ---------- */
quickBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        // 移除其他选中
        quickBtns.forEach(b => b.classList.remove("selected"));
        // 选中当前
        btn.classList.add("selected");
        // 清空自定义输入
        datePicker.value = "";
        timePicker.value = "";
        // 更新选中
        selectedTime = btn.dataset.time;
        selectedTimeEl.textContent = selectedTime;
    });
});

/* ---------- 时间页：自定义时间输入 ---------- */
function updateCustomTime() {
    const d = datePicker.value;
    const t = timePicker.value;
    if (d && t) {
        // 取消快捷选中
        quickBtns.forEach(b => b.classList.remove("selected"));
        // 格式化日期，转为中文友好格式
        const dateObj = new Date(d + "T" + t);
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, "0");
        const day = String(dateObj.getDate()).padStart(2, "0");
        const hh = String(dateObj.getHours()).padStart(2, "0");
        const mm = String(dateObj.getMinutes()).padStart(2, "0");
        selectedTime = `${y}年${m}月${day}日 ${hh}:${mm}`;
        selectedTimeEl.textContent = selectedTime;
    }
}

datePicker.addEventListener("change", updateCustomTime);
timePicker.addEventListener("change", updateCustomTime);

/* ---------- 时间页：设置date最小值为今天 ---------- */
(function setMinDate() {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    datePicker.min = `${y}-${m}-${d}`;
})();

/* ---------- 时间页：确认按钮 ---------- */
btnConfirmTime.addEventListener("click", () => {
    if (!selectedTime) {
        // 没选时间，抖动提示
        selectedTimeEl.style.color = "#FF3355";
        selectedTimeEl.textContent = "宝贝先选一个时间呀~🥺";
        setTimeout(() => {
            selectedTimeEl.style.color = "";
            selectedTimeEl.textContent = "还没选呢~";
        }, 1500);
        return;
    }

    // 按钮缩放反馈
    btnConfirmTime.style.transform = "scale(0.9) translateY(4px)";
    setTimeout(() => {
        btnConfirmTime.style.transform = "";
        // 提交数据
        submitResult("accept", selectedTime);
        // 视觉反馈（用 alert 太突兀，直接改按钮文字）
        btnConfirmTime.textContent = "好耶！出发啦 🎉💕";
        btnConfirmTime.disabled = true;
        // 2秒后给个可爱提示，保持在本页
        setTimeout(() => {
            alert("记录提交成功！宝贝我们到时候见哦~🍔💕");
        }, 300);
    }, 150);
});

/* ---------- 启动 ---------- */
window.addEventListener("DOMContentLoaded", () => {
    // 默认首页：显示不同意按钮
    document.body.classList.add("show-refuse-btn");
    initFallingHearts();
});
