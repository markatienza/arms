import { initializeApp } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-app.js";
import { getDatabase, ref, onValue, query, limitToLast, push, set } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAL2PbLoQhrc6DFEiFkHrA_D9rQfex3mWk",
    authDomain: "academic-room-occupancy-system.firebaseapp.com",
    databaseURL: "https://academic-room-occupancy-system-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "academic-room-occupancy-system",
    storageBucket: "academic-room-occupancy-system.firebasestorage.app",
    messagingSenderId: "377189345989",
    appId: "1:377189345989:web:e24cddd6bba2f1493bdeac",
    measurementId: "G-5QHR8LWXW2"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

let masterTimer, guestTimer;
let isMasterPresent = false, isGuestPresent = false;

let masterLastNotifiedMinute = 0;
let guestLastNotifiedMinute = 0;

window.toggleMenu = function() {
    const navLinks = document.getElementById('navLinks');
    if (navLinks) {
        navLinks.classList.toggle('active');
    }
};

// --- NOTIFICATION PERMISSION ---
function askPermission() {
    if (Notification.permission !== "granted") {
        Notification.requestPermission();
    }
}
window.addEventListener('click', askPermission, { once: true });

// --- AH E-LEARN LAB LISTENER ---
const masterRef = query(ref(db, 'room_history/AH_E_Learn_Lab'), limitToLast(1));
onValue(masterRef, (snapshot) => {
    const data = snapshot.val();
    const timerSection = document.getElementById('timer-section');
    const instName = document.getElementById('instName');

    if (data) {
        const keys = Object.keys(data);
        const lastLog = data[keys[keys.length - 1]]; 

        if (masterTimer) clearInterval(masterTimer);
        masterLastNotifiedMinute = 0; 

        if (lastLog.action === "TIME_IN") {
            isMasterPresent = true;
            if (instName) instName.innerText = lastLog.name;
            if (timerSection) timerSection.style.display = "block";
            startTimer(lastLog.timestamp, 'timer-display', 'master');
        } else {
            isMasterPresent = false;
            if (instName) instName.innerText = "---";
            if (timerSection) timerSection.style.display = "none";
        }
    }
    updateGlobalStatus();
});

// --- AH 301 LISTENER ---
const guestRef = query(ref(db, 'room_history/AH_301'), limitToLast(1));
onValue(guestRef, (snapshot) => {
    const data = snapshot.val();
    const guestCardContainer = document.getElementById('guest-card-container');

    if (data) {
        const keys = Object.keys(data);
        const lastLog = data[keys[keys.length - 1]]; 

        if (guestTimer) clearInterval(guestTimer);
        guestLastNotifiedMinute = 0; 

        if (lastLog.action === "WAITING") {
            isGuestPresent = false;
            if (guestCardContainer) guestCardContainer.style.display = "block";
            clearGuestUI();
        } else if (lastLog.action === "TIME_IN") {
            isGuestPresent = true;
            if (guestCardContainer) guestCardContainer.style.display = "none";
            renderGuestTimer(lastLog.name, lastLog.timestamp);
        } else {
            isGuestPresent = false;
            if (guestCardContainer) guestCardContainer.style.display = "none";
            clearGuestUI();
        }
    }
    updateGlobalStatus();
});

function clearGuestUI() {
    const container = document.getElementById('guest-timer-container');
    if (container) container.innerHTML = "";
}

function renderGuestTimer(name, timestamp) {
    const container = document.getElementById('guest-timer-container');
    if (!container) return;

    // Linisin muna ang container bago mag-render ulit
    container.innerHTML = `
        <div id="guest-timer-box">
            <hr style="border: 0; border-top: 1px solid #ddd; margin: 15px 0;">
            <p><strong>AH 301 Instructor:</strong> ${name}</p>
            <p style="margin-bottom: 5px;"><strong>Time Elapsed:</strong></p>
            <h2 id="guest-timer-display" style="margin: 0; font-size: 2.5rem;">00:00</h2>
        </div>
    `;
    startTimer(timestamp, 'guest-timer-display', 'guest');
}

function startTimer(startTimeStr, elementId, type) {
    if (type === 'master' && masterTimer) clearInterval(masterTimer);
    if (type === 'guest' && guestTimer) clearInterval(guestTimer);

    const browserStartTime = Date.now(); 

    function update() {
        const now = Date.now();
        const diff = now - browserStartTime; 

        const totalSeconds = Math.floor(diff / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;

        const display = document.getElementById(elementId);
        if (display) {
            display.innerText = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
            
            if (mins >= 1) {
                display.style.color = "red";
                const roomName = (type === 'master') ? "AH E-LEARN LAB" : "AH 301";
                let lastMinute = (type === 'master') ? masterLastNotifiedMinute : guestLastNotifiedMinute;

                if (mins > lastMinute) {
                    if (Notification.permission === "granted") {
                        new Notification("OVERTIME!!", {
                            body: `${roomName} - ${mins} minute OVERTIME`,
                            icon: "https://cdn-icons-png.flaticon.com/512/564/564619.png"
                        });
                    }
                    if (type === 'master') masterLastNotifiedMinute = mins;
                    else guestLastNotifiedMinute = mins;
                }
            } else {
                display.style.color = "#2c396e";
            }
        }
    }

    const interval = setInterval(update, 1000);
    if (type === 'master') masterTimer = interval;
    else guestTimer = interval;
    update();
}

function updateGlobalStatus() {
    const statusLabel = document.getElementById('roomStatus');
    const vacantList = document.getElementById('vacant-list');
    const occupiedList = document.getElementById('occupied-list');

    if (!vacantList || !occupiedList) return;

    let vHTML = ""; let oHTML = "";

    if (isMasterPresent) oHTML += `<div class="pill">AH E-LEARN LAB</div>`;
    else vHTML += `<div class="pill">AH E-LEARN LAB</div>`;

    if (isGuestPresent) oHTML += `<div class="pill">AH 301</div>`;
    else vHTML += `<div class="pill">AH 301</div>`;

    vacantList.innerHTML = vHTML;
    occupiedList.innerHTML = oHTML;

    if (statusLabel) {
        statusLabel.innerText = (!isMasterPresent && !isGuestPresent) ? "VACANT" : "OCCUPIED";
        statusLabel.className = (!isMasterPresent && !isGuestPresent) ? "status vacant" : "status occupied";
    }
}

updateGlobalStatus();

const acceptBtn = document.getElementById('guest-auth-btn');
if (acceptBtn) {
    acceptBtn.onclick = function() {
        const now = new Date();
        const timestampStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
        set(push(ref(db, 'room_history/AH_301')), {
            name: "Guest 01",
            action: "TIME_IN",
            timestamp: timestampStr
        });
    };
}
