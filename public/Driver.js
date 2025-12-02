// -----------------------------------------------------------------
// 1. FIREBASE INITIALIZATION & AUTH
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
const db = firebase.firestore();
const auth = firebase.auth();
const storage = firebase.storage();

let currentDriver = null;
let currentDriverProfileId = null; // To store the 'drivers' doc ID

// --- AUTH GUARD ---
auth.onAuthStateChanged((user) => {
    if (!user) {
        console.log("No user signed in. Redirecting to login.");
        window.location.href = "index.html";
    } else {
        console.log("Driver signed in:", user.email);
        currentDriver = user;
        verifyUserRole(user);
    }
});

async function verifyUserRole(user) {
    try {
        const userDoc = await db.collection("users").doc(user.uid).get();

        if (!userDoc.exists) {
            console.log("User doc not found. Signing out.");
            auth.signOut();
            window.location.href = "index.html";
            return;
        }

        const userData = userDoc.data();
        if (userData.role === 'admin') {
            console.log("Admin on driver page. Redirecting...");
            window.location.href = "AdminDashBoard.html";
            return;
        }

        // 1. Try to get driver profile by UID (New Standard)
        let driverDoc = await db.collection("drivers").doc(user.uid).get();
        
        // 2. Fallback: Query by email (Legacy Support)
        if (!driverDoc.exists) {
            console.log("Driver profile not found by UID, trying email fallback...");
            const driverQuery = db.collection("drivers").where("email", "==", userData.email);
            const driverSnapshot = await driverQuery.get();
            if (!driverSnapshot.empty) {
                driverDoc = driverSnapshot.docs[0];
            }
        }

        if (!driverDoc.exists) {
            console.error("Driver role confirmed, but no matching profile in 'drivers' collection.");
            initializeApp(userData, null, null);
        } else {
            currentDriverProfileId = driverDoc.id; // Save the driver's doc ID
            initializeApp(userData, driverDoc.data(), currentDriverProfileId);
        }

    } catch (error) {
        console.error("Error verifying user role:", error);
        auth.signOut();
        window.location.href = "index.html";
    }
}

// --- FIREBASE STORAGE HELPER ---
async function uploadFileToStorage(file, path) {
    if (!file) return null;
    const filePath = `${path}/${Date.now()}_${file.name}`;
    const storageRef = storage.ref(filePath);
    try {
        console.log(`Uploading ${file.name} to ${path}...`);
        const snapshot = await storageRef.put(file);
        const downloadURL = await snapshot.ref.getDownloadURL();
        console.log("File available at", downloadURL);
        return downloadURL;
    } catch (error) {
        console.error("File upload error:", error);
        return null;
    }
}

// -----------------------------------------------------------------
// 2. DRIVER DASHBOARD APPLICATION
// -----------------------------------------------------------------

// DOM Elements
const elements = {
    // Navigation
    navBtns: document.querySelectorAll('.nav-btn'),
    sections: {
        deliveries: document.getElementById('deliveriesSection'),
        profile: document.getElementById('profileSection') // This is now the card container
    },
    mainTitle: document.getElementById('mainTitle'),

    // Deliveries
    deliveriesTableBody: document.getElementById('deliveriesTableBody'),
    noDeliveriesMsg: document.getElementById('noDeliveriesMsg'),

    // Profile (Display)
    driverNameDisplay: document.getElementById('driverNameDisplay'),

    // Profile Modal
    // 'editProfileBtn' is no longer here, it will be on the dynamic card
    editProfileModal: document.getElementById('editProfileModal'),
    closeProfileModalBtn: document.getElementById('closeProfileModalBtn'),
    cancelProfileBtn: document.getElementById('cancelProfileBtn'),
    editProfileForm: document.getElementById('editProfileForm'),

    // File Upload
    profilePictureInput: document.getElementById('profilePictureInput'),
    uploadBtn: document.getElementById('uploadBtn'),
    fileName: document.getElementById('fileName'),
    picturePreview: document.getElementById('picturePreview')
};

// Global state for file
const state = {
    selectedImage: null,
    originalImageUrl: null
};

// --- Modal Management Class ---
class ModalManager {
    constructor(modalElement, formElement) {
        this.modal = modalElement;
        this.form = formElement;
        this.closeBtn = this.modal?.querySelector('.close-btn');
        this.cancelBtn = this.modal?.querySelector('.cancel-btn, #cancelBtn');
        this.init();
    }

    init() {
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        
        // Close on backdrop click
        this.modal?.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });
    }

    open() {
        if (!this.modal) {
            console.error("Modal element not found!");
            return;
        }
        console.log("Opening modal:", this.modal.id);
        this.modal.classList.remove('hidden');
        this.modal.style.display = 'flex'; // Ensure it's visible
    }

    close() {
        if (!this.modal) return;
        this.modal.classList.add('hidden');
        this.modal.style.display = 'none';
        this.form?.reset();
    }
}

// --- File Upload Class ---
class FileUpload {
    constructor(inputElement, uploadBtn, fileNameElement, previewElement, stateProperty) {
        this.input = inputElement;
        this.uploadBtn = uploadBtn;
        this.fileName = fileNameElement;
        this.preview = previewElement;
        this.stateProperty = stateProperty;
        this.init();
    }

    init() {
        this.uploadBtn?.addEventListener('click', () => this.input?.click());
        this.input?.addEventListener('change', (e) => this.handleFileSelect(e));
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (!file) return;
        this.fileName.textContent = file.name;
        state[this.stateProperty] = file;
        this.previewImage(file);
    }

    previewImage(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            this.preview.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
        };
        reader.readAsDataURL(file);
    }

    reset(defaultImageUrl = null) {
        state[this.stateProperty] = null;
        this.fileName.textContent = 'No file chosen';
        if (defaultImageUrl) {
            this.preview.innerHTML = `<img src="${defaultImageUrl}" alt="Preview">`;
            state.originalImageUrl = defaultImageUrl;
        } else {
            this.preview.innerHTML = '<div class="placeholder-picture"><span>No Image</span></div>';
            state.originalImageUrl = null;
        }
        this.input.value = null;
    }
}

// --- Navigation ---
class Navigation {
    constructor() {
        this.navMap = new Map([
            ['deliveriesBtn', { section: 'deliveries', title: 'My Deliveries' }],
            ['profileBtn', { section: 'profile', title: 'My Profile' }]
        ]);
        this.init();
    }

    init() {
        this.navMap.forEach((config, btnId) => {
            const btn = document.getElementById(btnId);
            if (btn) {
                btn.addEventListener('click', () => this.showSection(config.section, config.title, btn));
            }
        });
        this.showSection('deliveries', 'My Deliveries', document.getElementById('deliveriesBtn'));
    }

    showSection(sectionName, title, activeBtn) {
        Object.values(elements.sections).forEach(section => section.classList.add('hidden'));
        elements.sections[sectionName]?.classList.remove('hidden');
        elements.navBtns.forEach(btn => btn.classList.remove('active'));
        activeBtn?.classList.add('active');
        elements.mainTitle.textContent = title;
    }
}

// --- Profile Manager ---
class ProfileManager {
    constructor(userData, driverProfileId) {
        this.userData = userData;
        this.driverProfileId = driverProfileId; // The ID from 'drivers' collection
        this.currentDriverData = null; // To store the latest data

        this.profileModal = new ModalManager(
            elements.editProfileModal,
            elements.editProfileForm
        );

        this.fileUpload = new FileUpload(
            elements.profilePictureInput,
            elements.uploadBtn,
            elements.fileName,
            elements.picturePreview,
            'selectedImage'
        );

        this.init();
    }

    init() {
        if (!this.driverProfileId) {
            console.log("Driver profile ID is missing.");
            elements.driverNameDisplay.textContent = this.userData.firstName || "Driver";
            return;
        }

        // Listen for real-time changes to the profile
        db.collection("drivers").doc(this.driverProfileId).onSnapshot((doc) => {
            if (doc.exists) {
                this.currentDriverData = doc.data(); // Store latest data
                this._renderProfileCard(this.currentDriverData);

                // Also update the header display name
                elements.driverNameDisplay.textContent = this.currentDriverData.firstname || this.currentDriverData.firstName;
            } else {
                console.error("Driver profile document not found!");
            }
        }, (error) => {
            console.error("Error listening to profile changes:", error);
        });

        // Add listeners for modal form submission
        elements.editProfileForm.addEventListener('submit', (e) => this._handleUpdateProfile(e));
        this._addCardEventListener();
    }

    _renderProfileCard(driver) {
        const html = this._createDriverCardHTML(driver);
        elements.sections.profile.innerHTML = html;
        this._addCardEventListener();
    }

    // Creates the card HTML, matching the Admin Dashboard theme
    _createDriverCardHTML(driver) {
        // Handle potential casing differences
        const firstName = driver.firstName || driver.firstname || '';
        const lastName = driver.lastName || driver.lastname || '';
        const rawStatus = driver.status || 'available';
        const statusClass = rawStatus.toLowerCase().replace(/[\s_]+/g, '-');
        
        // Use profilePicture from driver data, or a placeholder if missing
        const profilePic = driver.profilePicture || 'https://via.placeholder.com/150';

        // This HTML structure matches the .m-card style from Admin.js and style.css
        return `
        <div class="driver-card m-card status-${statusClass}-border" data-id="${this.driverProfileId}">
            <div class="card-header-img">
                <img src="${profilePic}" alt="${firstName} ${lastName}">
                <span class="card-status status-${statusClass}">${rawStatus}</span>
            </div>
            <div class="card-body">
                <h3>${firstName} ${lastName}</h3>
                <div class="sub-text">${driver.email}</div>
                
                <div class="card-info">
                    <div style="display:flex; justify-content:space-between;">
                        <span>Contact:</span> <span style="color:white;">${driver.contact || 'N/A'}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span>License:</span> <span style="color:white;">${driver.license || 'N/A'}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span>Expires:</span> <span style="color:white;">${driver.expiration || 'N/A'}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span>Gender:</span> <span style="color:white;">${this.capitalizeFirst(driver.gender)}</span>
                    </div>
                </div>

                <div class="driver-bio-section" style="margin-top: 15px; text-align: left; font-size: 0.9rem; color: #ccc; border-top: 1px solid #555; padding-top: 10px;">
                    <strong style="color: #fff;">Biography:</strong>
                    <p style="margin-top: 5px; font-style: italic;">${driver.bio || 'No biography yet.'}</p>
                </div>
            </div>
            <div class="card-actions">
                <button class="edit-btn">Edit Profile</button>
            </div>
        </div>
        `;
    }

    // Helper function to attach listener to the new card's button
    _addCardEventListener() {
        const editBtn = elements.sections.profile.querySelector('.edit-btn');
        if (editBtn) {
            editBtn.addEventListener('click', () => this._handleOpenEditModal());
        }
    }

    // Helper function
    capitalizeFirst(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    // Opens the modal and fills it with current data
    _handleOpenEditModal() {
        if (!this.currentDriverData) {
            alert("Profile data not loaded yet. Please wait.");
            return;
        }

        const data = this.currentDriverData;
        const form = elements.editProfileForm;

        form.querySelector('#profileFirstname').value = data.firstName || data.firstname || '';
        form.querySelector('#profileLastname').value = data.lastName || data.lastname || '';
        form.querySelector('#profileContact').value = data.contact || '';
        form.querySelector('#profileGender').value = data.gender || 'male';
        form.querySelector('#profileLicense').value = data.license || '';
        form.querySelector('#profileExpiration').value = data.expiration || '';
        form.querySelector('#profileBio').value = data.bio || '';

        this.fileUpload.reset(data.profilePicture);
        this.profileModal.open();
    }

    // Saves the changes from the modal
    async _handleUpdateProfile(e) {
        e.preventDefault();

        let newImageURL = null;
        const file = state.selectedImage;

        if (file) {
            newImageURL = await uploadFileToStorage(file, 'driverImages');
            if (newImageURL === null) {
                alert("Error uploading image. Please try again.");
                return;
            }
        }

        const form = elements.editProfileForm;
        const updatedData = {
            firstName: form.querySelector('#profileFirstname').value,
            lastName: form.querySelector('#profileLastname').value,
            contact: form.querySelector('#profileContact').value,
            gender: form.querySelector('#profileGender').value,
            license: form.querySelector('#profileLicense').value,
            expiration: form.querySelector('#profileExpiration').value,
            bio: form.querySelector('#profileBio').value,
            profilePicture: newImageURL ? newImageURL : state.originalImageUrl
        };

        try {
            await db.collection("drivers").doc(this.driverProfileId).update(updatedData);
            alert("Profile updated successfully!");
            this.profileModal.close();
            // No need to manually update the UI, the .onSnapshot listener will do it!
        } catch (error) {
            console.error("Error updating profile: ", error);
            alert("Failed to update profile.");
        }
    }
}

// --- Delivery List Manager for DRIVER ---
class DeliveryListManager {
    // We now require the driver's full name to filter the list
    constructor(driverName) {
        this.driverName = driverName;
        this.deliveriesTableBody = document.querySelector('#deliveriesSection .deliveries-table tbody');
        this.loadDeliveries();
    }

    loadDeliveries() {
        if (!this.deliveriesTableBody) {
            console.error("Driver Deliveries Table Body not found.");
            return;
        }

        console.log("Filtering deliveries for driver:", this.driverName);

        // CRITICAL FILTER: Only fetch deliveries where the driverName matches the logged-in driver
        db.collection("deliveries")
            .where('driverName', '==', this.driverName)
            .onSnapshot((snapshot) => {
                this.deliveriesTableBody.innerHTML = ''; // Clear table

                if (snapshot.empty) {
                    this.deliveriesTableBody.innerHTML = '<tr><td colspan="6">No active deliveries assigned to you.</td></tr>';
                    return;
                }

                snapshot.forEach((doc) => {
                    const data = doc.data();
                    this.renderDeliveryRow(doc.id, data);
                });
            });
    }

    renderDeliveryRow(docId, deliveryData) {
        const rowElement = document.createElement('tr');

        // Format Status
        const status = deliveryData.status || '';
        const statusText = status.toUpperCase();
        
        let statusClass = 'status-on-delivery';
        if (status === 'delivered') statusClass = 'status-delivered';
        if (status === 'pending') statusClass = 'status-pending';

        let actionsHtml = '';
        if (status === 'pending') {
            actionsHtml = `
                <button class="accept-btn">Accept</button>
                <button class="cancel-btn-table">Cancel</button>
            `;
        } else {
            actionsHtml = `<button class="edit-btn-table">Update Status</button>`;
        }

        // This is the structure from DriverDashBoard.html
        rowElement.innerHTML = `
            <td>${deliveryData.truckId}</td>
            <td>${deliveryData.product}</td>
            <td>${deliveryData.destination}</td>
            <td><span class="${statusClass}">${statusText}</span></td>
            <td>${deliveryData.eta}</td>
            <td>${actionsHtml}</td>
        `;

        this.deliveriesTableBody.appendChild(rowElement);

        // Add event listeners
        if (status === 'pending') {
            rowElement.querySelector('.accept-btn').addEventListener('click', () => this.updateDeliveryStatus(docId, 'on-delivery', deliveryData));
            rowElement.querySelector('.cancel-btn-table').addEventListener('click', () => this.updateDeliveryStatus(docId, 'cancelled', deliveryData));
        } else {
            rowElement.querySelector('.edit-btn-table').addEventListener('click', (e) => {
                alert("Update Status feature coming soon!");
            });
        }
    }

    async updateDeliveryStatus(docId, newStatus, deliveryData) {
        try {
            const batch = db.batch();
            const deliveryRef = db.collection("deliveries").doc(docId);
            
            batch.update(deliveryRef, { status: newStatus });

            // Update driver status based on action
            if (deliveryData.driver) {
                const driverRef = db.collection("drivers").doc(deliveryData.driver);
                if (newStatus === 'cancelled') {
                    batch.update(driverRef, { status: 'available' });
                } else if (newStatus === 'on-delivery') {
                    batch.update(driverRef, { status: 'on-delivery' });
                }
            }
            
            // Also update truck status if needed
            if (deliveryData.truck && newStatus === 'cancelled') {
                 const truckRef = db.collection("trucks").doc(deliveryData.truck);
                 batch.update(truckRef, { status: 'available' });
            }

            await batch.commit();
            alert(`Delivery ${newStatus === 'cancelled' ? 'cancelled' : 'accepted'} successfully!`);

        } catch (error) {
            console.error("Error updating status:", error);
            alert("Failed to update status.");
        }
    }
}

// --- Initialize the full application ---
function initializeApp(userData, driverData, driverProfileId) {
    new Navigation();

    console.log("Driver Data retrieved:", driverData);

    // Pass the 'drivers' doc ID to the profile manager
    new ProfileManager(userData, driverProfileId);

    // Use driverData if available, otherwise fallback to userData
    // This prevents a crash if the driver profile doesn't exist yet
    const data = driverData || userData || {};
    const firstName = data.firstName || data.firstname || '';
    const lastName = data.lastName || data.lastname || '';
    const driverFullName = `${firstName} ${lastName}`.trim();

    // Check Account Status
    if (data.status === 'waiting_approval') {
        showStatusModal('Approval Pending', 'Need an approval from the admin to continue.');
        return; 
    } else if (data.status === 'declined') {
        showStatusModal('Account Declined', "Sorry to inform you, you've been Declined and you cannot use your account.");
        return;
    }

    // Initialize the Delivery List Manager with the driver's full name
    new DeliveryListManager(driverFullName);

    // Update the display name in the header
    const nameDisplay = document.getElementById('driverNameDisplay');
    if (nameDisplay) nameDisplay.textContent = driverFullName;

    // Logout function
    document.querySelector('.logout').addEventListener('click', (e) => {
        e.preventDefault();
        auth.signOut().then(() => {
            // Redirect will happen via auth.onAuthStateChanged
            window.location.replace("index.html");
        }).catch((error) => {
            console.error("Logout Error:", error);
            alert("Logout failed.");
        });
    });
}

function showStatusModal(title, message) {
    const modal = document.getElementById('statusModal');
    const titleEl = document.getElementById('statusModalTitle');
    const msgEl = document.getElementById('statusModalMessage');
    const btn = document.getElementById('statusModalBtn');

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    
    if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    }

    // For blocking statuses, the button should log out
    btn.textContent = 'Logout';
    btn.onclick = () => {
        auth.signOut().then(() => window.location.href = 'index.html');
    };
}