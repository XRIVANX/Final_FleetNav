// -----------------------------------------------------------------
// 1. ADD FIREBASE INITIALIZATION
// -----------------------------------------------------------------
const firebaseConfig = {
    apiKey: "AIzaSyBw6zs69kC-95Xs0AAqYA0rQVeVDJLd6JA",
    authDomain: "fleetnav-5dacc.firebaseapp.com",
    projectId: "fleetnav-5dacc",
    storageBucket: "fleetnav-5dacc.firebasestorage.app",
    messagingSenderId: "304045460149",
    appId: "1:304045460149:web:5a4df1f8ede74afbc10cfc",
    measurementId: "G-DTBEZT7P9B"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// -----------------------------------------------------------------
// 2. PAGE NAVIGATION
// -----------------------------------------------------------------
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
}

// --- Navigation Listeners ---
document.getElementById('go-to-driver-login').addEventListener('click', (e) => { e.preventDefault(); showPage('driver-login-page'); });
document.getElementById('go-to-admin-login').addEventListener('click', (e) => { e.preventDefault(); showPage('admin-login-page'); });
document.getElementById('go-to-register-select').addEventListener('click', (e) => { e.preventDefault(); showPage('register-select-page'); });
document.getElementById('go-to-driver-register').addEventListener('click', (e) => { e.preventDefault(); showPage('driver-register-page'); });
document.getElementById('go-to-admin-register').addEventListener('click', (e) => { e.preventDefault(); showPage('admin-register-page'); });
document.getElementById('go-to-login-from-register-select').addEventListener('click', (e) => { e.preventDefault(); showPage('login-select-page'); });
document.getElementById('go-to-login-from-driver-register').addEventListener('click', (e) => { e.preventDefault(); showPage('login-select-page'); });
document.getElementById('go-to-login-from-admin-register').addEventListener('click', (e) => { e.preventDefault(); showPage('login-select-page'); });
document.getElementById('go-to-register-from-admin-login').addEventListener('click', (e) => { e.preventDefault(); showPage('register-select-page'); });
document.getElementById('go-to-register-from-driver-login').addEventListener('click', (e) => { e.preventDefault(); showPage('register-select-page'); });
document.getElementById('go-to-forgot-password-admin').addEventListener('click', (e) => { e.preventDefault(); showPage('forgot-password-page'); });
document.getElementById('go-to-forgot-password-driver').addEventListener('click', (e) => { e.preventDefault(); showPage('forgot-password-page'); });
document.getElementById('go-to-login-from-forgot').addEventListener('click', (e) => { e.preventDefault(); showPage('login-select-page'); });


// -----------------------------------------------------------------
// 3. FIREBASE AUTHENTICATION LOGIC
// -----------------------------------------------------------------

// --- ROLE CHECKING FUNCTION ---
async function checkRoleAndRedirect(user, silent = false) {
    if (!user) return;

    try {
        const userDoc = await db.collection("users").doc(user.uid).get();

        if (userDoc.exists) {
            const userData = userDoc.data();
            if (userData.role === 'admin') {
                if (!silent) alert("Admin login successful. Redirecting...");
                window.location.href = "AdminDashBoard.html";
            } else if (userData.role === 'driver') {
                // Check driver status in 'drivers' collection
                const driverDoc = await db.collection("drivers").doc(user.uid).get();
                if (driverDoc.exists) {
                    const driverData = driverDoc.data();
                    if (driverData.status === 'waiting_approval') {
                        alert("Your account is waiting for admin approval. Please try again later.");
                        auth.signOut();
                        return;
                    } else if (driverData.status === 'declined') {
                        alert("Your account request has been declined by an admin.");
                        auth.signOut();
                        return;
                    }
                }
                
                if (!silent) alert("Driver login successful. Redirecting...");
                window.location.href = "DriverDashBoard.html";
            } else {
                alert("No role found for this user.");
                auth.signOut();
            }
        } else {
            alert("User data not found. Contact administrator.");
            auth.signOut();
        }
    } catch (error) {
        alert(`Error checking user role: ${error.message}`);
        auth.signOut();
    }
}


// --- DRIVER REGISTRATION ---
document.getElementById('driver-register-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = document.getElementById('driver-register-email').value;
    const password = document.getElementById('driver-register-password').value;
    const confirm = document.getElementById('driver-register-confirm').value;
    const firstName = document.getElementById('driver-register-firstname').value;
    const lastName = document.getElementById('driver-register-lastname').value;

    if (!email || !password || !firstName || !lastName) {
        alert("Please fill in all fields.");
        return;
    }
    if (password !== confirm) {
        alert("Passwords do not match.");
        return;
    }

    try {
        // 1. Create user in Auth
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        // 2. Create user document in 'users' collection
        await db.collection("users").doc(user.uid).set({
            email: user.email,
            firstName: firstName,
            lastName: lastName,
            role: "driver" // Set role to 'driver'
        });

        // 3. Create profile document in 'drivers' collection using UID
        await db.collection("drivers").doc(user.uid).set({
            email: user.email,
            firstName: firstName,
            lastName: lastName,
            // Add other default fields as needed
            contact: "",
            license: "",
            licenseExpires: "",
            gender: "male",
            status: "waiting_approval",
            profilePicture: ""
        });

        alert("Driver registration successful! Please wait for admin approval.");
        await checkRoleAndRedirect(user, true); 

    } catch (error) {
        alert(`Error: ${error.message}`);
    }
});

// --- ADMIN REGISTRATION ---
document.getElementById('admin-register-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-register-email').value;
    const password = document.getElementById('admin-register-password').value;
    const confirm = document.getElementById('admin-register-confirm').value;
    const firstName = document.getElementById('admin-register-firstname').value;
    const lastName = document.getElementById('admin-register-lastname').value;

    if (!email || !password || !firstName || !lastName) {
        alert("Please fill in all fields.");
        return;
    }
    if (password !== confirm) {
        alert("Passwords do not match.");
        return;
    }

    try {
        // 1. Create user in Auth
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        // 2. Create user document in 'users' collection
        await db.collection("users").doc(user.uid).set({
            email: user.email,
            firstName: firstName,
            lastName: lastName,
            role: "admin" // Set role to 'admin'
        });

        alert("Admin registration successful!");
        await checkRoleAndRedirect(user); // Login and redirect

    } catch (error) {
        alert(`Error: ${error.message}`);
    }
});

// --- ADMIN LOGIN ---
document.getElementById('admin-login-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value;
    const password = document.getElementById('admin-password').value;

    if (!email || !password) {
        alert("Please enter email and password.");
        return;
    }

    try {
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        await checkRoleAndRedirect(userCredential.user);
    } catch (error) {
        alert(`Error: ${error.message}`);
    }
});

// --- DRIVER LOGIN ---
document.getElementById('driver-login-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = document.getElementById('driver-email').value;
    const password = document.getElementById('driver-password').value;

    if (!email || !password) {
        alert("Please enter email and password.");
        return;
    }

    try {
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        await checkRoleAndRedirect(userCredential.user);
    } catch (error) {
        alert(`Error: ${error.message}`);
    }
});

// --- "Forgot Password" Logic ---
document.getElementById('reset-password-btn').addEventListener('click', (e) => {
    e.preventDefault();
    const email = document.getElementById('forgot-email').value;

    if (!email) {
        alert("Please enter your email address.");
        return;
    }
    auth.sendPasswordResetEmail(email)
        .then(() => {
            alert("Password reset email sent! Check your inbox.");
            showPage('login-select-page'); // Send them back to login
        })
        .catch((error) => {
            alert(`Error: ${error.message}`);
        });
});

// Make sure the page loads correctly
document.addEventListener('DOMContentLoaded', function () {
    showPage('login-select-page');
});

// --- AUTO-REDIRECT IF LOGGED IN ---
auth.onAuthStateChanged((user) => {
    if (user) {
        console.log("User already signed in. Redirecting...");
        checkRoleAndRedirect(user, true); // true for silent mode
    }
});

// Global Password Toggle
window.togglePasswordVisibility = function(icon) {
    const input = icon.previousElementSibling;
    if (input && input.type === "password") {
        input.type = "text";
        icon.textContent = "👁️"; 
    } else if (input) {
        input.type = "password";
        icon.textContent = "🙈";
    }
};