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

// Initialize Secondary App for User Creation (to avoid logging out admin)
let secondaryApp;
let secondaryAuth;
try {
    secondaryApp = firebase.initializeApp(firebaseConfig, "Secondary");
    secondaryAuth = secondaryApp.auth();
} catch (e) {
    secondaryApp = firebase.app("Secondary");
    secondaryAuth = secondaryApp.auth();
}

// --- AUTH GUARD ---
auth.onAuthStateChanged((user) => {
    if (!user) {
        console.log("No user signed in. Redirecting to login.");
        window.location.href = "index.html";
    } else {
        console.log("Admin signed in:", user.email);
        verifyUserRole(user);
    }
});

async function verifyUserRole(user) {
    try {
        const doc = await db.collection("users").doc(user.uid).get();
        if (doc.exists) {
            const userData = doc.data();
            if (userData.role !== 'admin') {
                console.log("User is not admin. Redirecting...");
                window.location.href = "DriverDashBoard.html";
            } else {
                // Populate Name
                const firstNameEl = document.getElementById('userFirstName');
                const lastNameEl = document.getElementById('userLastName');
                if (firstNameEl) firstNameEl.textContent = userData.firstName || userData.firstname || 'Admin';
                if (lastNameEl) lastNameEl.textContent = userData.lastName || userData.lastname || '';
            }
        } else {
            console.log("User document not found.");
            auth.signOut();
        }
    } catch (error) {
        console.error("Error verifying role:", error);
    }
}

// -----------------------------------------------------------------
// 2. DOM ELEMENTS
// -----------------------------------------------------------------
const elements = {
    // Navigation Buttons
    dashboardBtn: document.getElementById('dashboardBtn'),
    driversBtn: document.getElementById('driversBtn'),
    trucksBtn: document.getElementById('trucksBtn'),
    deliveriesBtn: document.getElementById('deliveriesBtn'),
    historyReportsBtn: document.getElementById('historyReportsBtn'),

    // Sections
    dashboardSection: document.getElementById('dashboardSection'),
    driversSection: document.getElementById('driversSection'),
    trucksSection: document.getElementById('trucksSection'),
    deliveriesSection: document.getElementById('deliveriesSection'),
    historyReportsSection: document.getElementById('historyReportsSection'),

    // Titles
    mainTitle: document.getElementById('mainTitle'),

    // Modals
    addDriverModal: document.getElementById('addDriverModal'),
    addTruckModal: document.getElementById('addTruckModal'),
    addDeliveryModal: document.getElementById('addDeliveryModal'),

    // Forms
    addDriverForm: document.getElementById('addDriverForm'),
    addTruckForm: document.getElementById('addTruckForm'),
    addDeliveryForm: document.getElementById('addDeliveryForm'),

    // Buttons
    addDriverBtn: document.getElementById('addDriverBtn'),
    addTruckBtn: document.getElementById('addTruckBtn'),
    addDeliveryBtn: document.getElementById('addDeliveryBtn'),
    downloadExcelBtn: document.getElementById('downloadExcelBtn'),

    // Grids & Tables
    driversGrid: document.getElementById('driversGrid'),
    trucksGrid: document.getElementById('trucksGrid'),
    deliveryTables: document.querySelectorAll('.deliveries-table tbody'),

    // Inputs
    profilePictureInput: document.getElementById('profilePicture'),
    truckPictureInput: document.getElementById('truckPicture'),
    picturePreview: document.getElementById('picturePreview'),
    truckPicturePreview: document.getElementById('truckPicturePreview'),
    fileName: document.getElementById('fileName'),
    truckFileName: document.getElementById('truckFileName'),

    // Selects
    driverSelect: document.getElementById('driverSelect'),
    truckSelect: document.getElementById('truckSelect'),
};

// -----------------------------------------------------------------
// 3. UTILITY CLASSES
// -----------------------------------------------------------------

// Modal Manager
class ModalManager {
    constructor(modalElement, formElement) {
        this.modal = modalElement;
        this.form = formElement;
        this.closeBtn = this.modal?.querySelector('.close-btn');
        this.cancelBtn = this.modal?.querySelector('.cancel-btn');
        this.setup();
    }

    setup() {
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        window.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });
    }

    open(title) {
        if (!this.modal) return;
        if (title) {
            const titleEl = this.modal.querySelector('h2');
            if (titleEl) titleEl.textContent = title;
        }
        this.modal.classList.remove('hidden');
        this.modal.style.display = 'flex';
    }

    close() {
        if (!this.modal) return;
        this.modal.classList.add('hidden');
        this.modal.style.display = 'none';
        this.form?.reset();
    }

    fillForm(data) {
        if (!this.form || !data) return;
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                const field = this.form.elements[key];
                if (field && field.type !== 'file') {
                    field.value = data[key];
                }
            }
        }
    }
}

// File Upload Manager
class FileUpload {
    constructor(inputEl, previewEl, fileTextEl) {
        this.input = inputEl;
        this.preview = previewEl;
        this.text = fileTextEl;
        this.file = null;
        this.setup();
    }

    setup() {
        this.input?.addEventListener('change', (e) => this.handleFileSelect(e));
    }

    handleFileSelect(e) {
        this.file = e.target.files[0];
        if (this.file) {
            if (this.text) this.text.textContent = this.file.name;
            const reader = new FileReader();
            reader.onload = (e) => this.setPreview(e.target.result);
            reader.readAsDataURL(this.file);
        } else {
            this.reset();
        }
    }

    setPreview(src) {
        if (this.preview) {
            this.preview.innerHTML = `<img src="${src}" alt="Preview" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
        }
    }

    reset() {
        this.file = null;
        if (this.text) this.text.textContent = 'No file chosen';
        if (this.preview) {
            const img = this.preview.querySelector('img');
            if (img) img.remove();
        }
        if (this.input) this.input.value = null;
    }

    async upload(path) {
        if (!this.file) throw new Error("No file selected");
        const storageRef = storage.ref();
        const fileRef = storageRef.child(`${path}/${Date.now()}_${this.file.name}`);
        const snapshot = await fileRef.put(this.file);
        return await snapshot.ref.getDownloadURL();
    }
}

// Navigation Manager
class Navigation {
    constructor() {
        this.navButtons = {
            dashboardBtn: { section: elements.dashboardSection, title: 'DASHBOARD' },
            driversBtn: { section: elements.driversSection, title: 'DRIVERS MANAGEMENT' },
            trucksBtn: { section: elements.trucksSection, title: 'TRUCKS MANAGEMENT' },
            deliveriesBtn: { section: elements.deliveriesSection, title: 'DELIVERY MANAGEMENT' },
            historyReportsBtn: { section: elements.historyReportsSection, title: 'HISTORY REPORTS' },
        };
        this.allSections = [
            elements.dashboardSection,
            elements.driversSection,
            elements.trucksSection,
            elements.deliveriesSection,
            elements.historyReportsSection
        ];
        this.init();
    }

    init() {
        for (const [btnId, info] of Object.entries(this.navButtons)) {
            const btn = elements[btnId];
            btn?.addEventListener('click', () => this.showSection(info.section, btn, info.title));
        }
        this.showSection(elements.dashboardSection, elements.dashboardBtn, 'DASHBOARD');
    }

    showSection(sectionToShow, activeBtn, title) {
        this.allSections.forEach(section => {
            if (section) section.classList.add('hidden');
        });
        if (sectionToShow) sectionToShow.classList.remove('hidden');

        for (const btnId in this.navButtons) {
            elements[btnId]?.classList.remove('active');
        }
        activeBtn?.classList.add('active');

        if (elements.mainTitle) elements.mainTitle.textContent = title;
    }
}

// -----------------------------------------------------------------
// 4. FEATURE MANAGERS
// -----------------------------------------------------------------

// Dashboard Status Manager
class DashboardStatusManager {
    constructor() {
        this.init();
    }

    init() {
        this.listenForDriverStatus();
        this.listenForVehicleStatus();
        this.listenForActiveDeliveries();
    }

    listenForActiveDeliveries() {
        db.collection("deliveries")
            .where("status", "in", ["pending", "on-delivery"])
            .onSnapshot(
                (snapshot) => {
                    const tbody = document.getElementById('activeDeliveriesList');
                    if (!tbody) return;

                    tbody.innerHTML = '';

                    if (snapshot.empty) {
                        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #999;">No active deliveries</td></tr>';
                        return;
                    }

                    snapshot.forEach((doc) => {
                        const delivery = doc.data();
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>${delivery.driverName || 'N/A'}</td>
                            <td>${delivery.truckId || 'N/A'}</td>
                            <td>${delivery.product || 'N/A'}</td>
                            <td>${delivery.destination || 'N/A'}</td>
                            <td><span class="status-badge status-${delivery.status}">${delivery.status}</span></td>
                            <td>${delivery.eta || 'N/A'}</td>
                            <td>
                                <button class="edit-btn" style="padding: 5px 10px; border-radius: 4px; background: #4a90e2; color: white; border: none; cursor: pointer;">Edit</button>
                            </td>
                        `;

                        const editBtn = row.querySelector('.edit-btn');
                        editBtn.addEventListener('click', () => {
                            if (window.app && window.app.deliveryManager) {
                                window.app.deliveryManager.openEditModal(doc.id, delivery);
                            } else {
                                console.error("Delivery Manager not found");
                            }
                        });

                        tbody.appendChild(row);
                    });
                },
                (error) => {
                    console.error("Error listening to active deliveries:", error);
                }
            );
    }

    listenForDriverStatus() {
        db.collection("drivers").onSnapshot(
            (snapshot) => {
                const available = [];
                const pending = [];
                const onDelivery = [];

                snapshot.forEach((doc) => {
                    const driver = doc.data();
                    const driverInfo = {
                        name: `${driver.firstName || driver.firstname || ''} ${driver.lastName || driver.lastname || ''}`.trim(),
                        status: driver.status
                    };

                    if (driver.status === 'available') {
                        available.push(driverInfo);
                    } else if (driver.status === 'pending') {
                        pending.push(driverInfo);
                    } else if (['on-duty', 'on_delivery', 'on-delivery'].includes(driver.status)) {
                        onDelivery.push(driverInfo);
                    }
                });

                this.updateDriverStatus(available, pending, onDelivery);
            },
            (error) => {
                console.error("Error listening to driver status:", error);
            }
        );
    }

    updateDriverStatus(available, pending, onDelivery) {
        const availableCount = document.getElementById('driverAvailableCount');
        const pendingCount = document.getElementById('driverPendingCount');
        const onDeliveryCount = document.getElementById('driverOnDeliveryCount');

        if (availableCount) availableCount.textContent = available.length;
        if (pendingCount) pendingCount.textContent = pending.length;
        if (onDeliveryCount) onDeliveryCount.textContent = onDelivery.length;

        const availableList = document.getElementById('driverAvailableList');
        const pendingList = document.getElementById('driverPendingList');
        const onDeliveryList = document.getElementById('driverOnDeliveryList');

        if (availableList) {
            availableList.innerHTML = available.map((driver, index) => `
                <div class="status-item available">
                    <span class="name">${driver.name}</span>
                    <span class="driver-id">#DRV-${String(index + 1).padStart(3, '0')}</span>
                    <span class="availability-dot available-dot"></span>
                </div>
            `).join('');
        }

        if (pendingList) {
            pendingList.innerHTML = pending.map((driver, index) => `
                <div class="status-item pending">
                    <span class="name">${driver.name}</span>
                    <span class="driver-id">#DRV-${String(index + 1).padStart(3, '0')}</span>
                    <span class="availability-dot pending-dot"></span>
                </div>
            `).join('');
        }

        if (onDeliveryList) {
            onDeliveryList.innerHTML = onDelivery.map((driver, index) => `
                <div class="status-item on_delivery">
                    <span class="name">${driver.name}</span>
                    <span class="driver-id">#DRV-${String(index + 1).padStart(3, '0')}</span>
                    <span class="availability-dot on_delivery-dot"></span>
                </div>
            `).join('');
        }
    }

    listenForVehicleStatus() {
        db.collection("trucks").onSnapshot(
            (snapshot) => {
                const operation = [];
                const available = [];
                const maintenance = [];

                snapshot.forEach((doc) => {
                    const truck = doc.data();
                    const truckInfo = {
                        id: truck.truckId || doc.id,
                        model: truck.model || 'Unknown',
                        status: truck.status
                    };

                    if (truck.status === 'operation' || truck.status === 'on-operation') {
                        operation.push(truckInfo);
                    } else if (truck.status === 'available') {
                        available.push(truckInfo);
                    } else if (truck.status === 'maintenance') {
                        maintenance.push(truckInfo);
                    }
                });

                this.updateVehicleStatus(operation, available, maintenance);
            },
            (error) => {
                console.error("Error listening to vehicle status:", error);
            }
        );
    }

    updateVehicleStatus(operation, available, maintenance) {
        const operationCount = document.getElementById('truckOperationCount');
        const availableCount = document.getElementById('truckAvailableCount');
        const maintenanceCount = document.getElementById('truckMaintenanceCount');

        if (operationCount) operationCount.textContent = operation.length;
        if (availableCount) availableCount.textContent = available.length;
        if (maintenanceCount) maintenanceCount.textContent = maintenance.length;

        const operationList = document.getElementById('truckOperationList');
        const availableList = document.getElementById('truckAvailableList');
        const maintenanceList = document.getElementById('truckMaintenanceList');

        if (operationList) {
            operationList.innerHTML = operation.map(truck => `
                <div class="status-item operation">
                    <div style="display:flex; flex-direction:column; align-items:flex-start;">
                        <span class="vehicle">${truck.id}</span>
                        <span class="vehicle-model" style="font-size:0.8rem; color:#ccc;">${truck.model}</span>
                    </div>
                    <div class="status-wrapper">
                        <span class="availability-dot operation-dot"></span>
                        <span class="status-text">On Operation</span>
                    </div>
                </div>
            `).join('');
        }

        if (availableList) {
            availableList.innerHTML = available.map(truck => `
                <div class="status-item available">
                    <div style="display:flex; flex-direction:column; align-items:flex-start;">
                        <span class="vehicle">${truck.id}</span>
                        <span class="vehicle-model" style="font-size:0.8rem; color:#ccc;">${truck.model}</span>
                    </div>
                    <div class="status-wrapper">
                        <span class="availability-dot available-dot"></span>
                        <span class="status-text">Available</span>
                    </div>
                </div>
            `).join('');
        }

        if (maintenanceList) {
            maintenanceList.innerHTML = maintenance.map(truck => `
                <div class="status-item maintenance">
                    <div style="display:flex; flex-direction:column; align-items:flex-start;">
                        <span class="vehicle">${truck.id}</span>
                        <span class="vehicle-model" style="font-size:0.8rem; color:#ccc;">${truck.model}</span>
                    </div>
                    <div class="status-wrapper">
                        <span class="availability-dot maintenance-dot"></span>
                        <span class="status-text">Maintenance</span>
                    </div>
                </div>
            `).join('');
        }
    }
}

// Driver Manager
class DriverManager {
    constructor() {
        this.driverModal = new ModalManager(elements.addDriverModal, elements.addDriverForm);
        this.fileUpload = new FileUpload(elements.profilePictureInput, elements.picturePreview, elements.fileName);
        this.currentDriverId = null;
        this.init();
    }

    init() {
        elements.addDriverForm?.addEventListener('submit', (e) => this.handleFormSubmit(e));
        this.listenForDrivers();
    }

    listenForDrivers() {
        db.collection("drivers").onSnapshot(
            (snapshot) => {
                if (!elements.driversGrid) return;
                elements.driversGrid.innerHTML = '';

                if (snapshot.empty) {
                    elements.driversGrid.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; color: #999;">No drivers found.</p>';
                    return;
                }

                snapshot.forEach((doc) => {
                    const driver = doc.data();
                    this.renderDriverCard(doc.id, driver);
                });
            },
            (error) => {
                console.error("Error loading drivers:", error);
            }
        );
    }

    renderDriverCard(driverId, driver) {
        const card = document.createElement('div');
        
        // Normalize status for CSS class
        const rawStatus = driver.status || 'available';
        const statusClass = rawStatus.toLowerCase().replace(/[\s_]+/g, '-');
        const profilePic = driver.profilePictureUrl || 'https://via.placeholder.com/150';

        // Get driver name with fallback for both naming conventions
        const firstName = driver.firstName || driver.firstname || '';
        const lastName = driver.lastName || driver.lastname || '';

        // Add m-card and status border class
        card.className = `driver-card m-card status-${statusClass}-border`;

        card.innerHTML = `
            <div class="card-header-img">
                <img src="${profilePic}" alt="${firstName} ${lastName}">
                <span class="card-status status-${statusClass}">${rawStatus}</span>
            </div>
            <div class="card-body">
                <h3>${firstName} ${lastName}</h3>
                <div class="sub-text">${driver.email}</div>
                <div class="card-info">
                    <div style="display:flex; justify-content:space-between;">
                        <span>Contact:</span> <span style="color:white;">${driver.contact || ''}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span>License:</span> <span style="color:white;">${driver.license || ''}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between;">
                        <span>Expires:</span> <span style="color:white;">${driver.licenseExpires || ''}</span>
                    </div>
                </div>
            </div>
            <div class="card-actions">
                <button class="edit-btn">Edit</button>
                <button class="delete-btn">Delete</button>
            </div>
        `;

        card.querySelector('.edit-btn').addEventListener('click', () => this.openEditModal(driverId, driver));
        card.querySelector('.delete-btn').addEventListener('click', () => this.deleteDriver(driverId, driver));
        elements.driversGrid.appendChild(card);
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(elements.addDriverForm);
        const driverData = {
            firstName: formData.get('firstName'),
            lastName: formData.get('lastName'),
            email: formData.get('email'),
            contact: formData.get('contact'),
            license: formData.get('license'),
            licenseExpires: formData.get('licenseExpires'),
            status: formData.get('status'),
        };

        try {
            if (this.currentDriverId) {
                // EDIT MODE
                if (this.fileUpload.file) {
                    driverData.profilePictureUrl = await this.fileUpload.upload(`drivers/${this.currentDriverId}/profile`);
                }
                await db.collection("drivers").doc(this.currentDriverId).update(driverData);
                alert("Driver updated successfully!");
            } else {
                // ADD MODE (New Driver)
                const password = formData.get('password');
                const confirmPassword = formData.get('confirmPassword');

                if (!password || !confirmPassword) {
                    alert("Password fields are required for new drivers.");
                    return;
                }
                if (password !== confirmPassword) {
                    alert("Passwords do not match!");
                    return;
                }
                if (password.length < 6) {
                    alert("Password must be at least 6 characters.");
                    return;
                }

                // 1. Create User in Auth (Secondary App)
                const userCredential = await secondaryAuth.createUserWithEmailAndPassword(
                    formData.get('email'), 
                    password
                );
                const user = userCredential.user;

                // 2. Create User Document
                await db.collection("users").doc(user.uid).set({
                    email: user.email,
                    firstName: formData.get('firstName'),
                    lastName: formData.get('lastName'),
                    role: "driver"
                });

                // 3. Create Driver Document
                if (this.fileUpload.file) {
                    driverData.profilePictureUrl = await this.fileUpload.upload(`drivers/${user.uid}/profile`);
                }
                
                await db.collection("drivers").doc(user.uid).set(driverData);
                
                // Sign out secondary auth user
                await secondaryAuth.signOut();

                alert("Driver created successfully!");
            }
            this.driverModal.close();
            this.fileUpload.reset();
            this.currentDriverId = null;
        } catch (error) {
            console.error("Error saving driver:", error);
            alert(`Error: ${error.message}`);
        }
    }

    openEditModal(driverId, driver) {
        this.currentDriverId = driverId;
        this.driverModal.open('Edit Driver');
        this.driverModal.fillForm(driver);
        if (driver.profilePictureUrl) {
            this.fileUpload.setPreview(driver.profilePictureUrl);
        }
        
        // Hide password fields for edit mode
        const passwordContainers = this.driverModal.form.querySelectorAll('.password-container');
        passwordContainers.forEach(container => {
            container.style.display = 'none';
            const input = container.querySelector('input');
            if (input) input.required = false;
        });
    }

    openAddModal() {
        this.currentDriverId = null;
        this.driverModal.open('Add New Driver');
        
        // Show password fields for add mode
        const passwordContainers = this.driverModal.form.querySelectorAll('.password-container');
        passwordContainers.forEach(container => {
            container.style.display = '';
            const input = container.querySelector('input');
            if (input) input.required = true;
        });
    }

    async deleteDriver(driverId, driver) {
        const firstName = driver.firstName || driver.firstname || '';
        const lastName = driver.lastName || driver.lastname || '';
        if (confirm(`Delete driver ${firstName} ${lastName}?`)) {
            try {
                await db.collection("drivers").doc(driverId).delete();
                alert("Driver deleted successfully!");
            } catch (error) {
                console.error("Error deleting driver:", error);
                alert("Failed to delete driver.");
            }
        }
    }
}

// Truck Manager
class TruckManager {
    constructor() {
        this.truckModal = new ModalManager(elements.addTruckModal, elements.addTruckForm);
        this.fileUpload = new FileUpload(elements.truckPictureInput, elements.truckPicturePreview, elements.truckFileName);
        this.currentTruckId = null;
        this.init();
    }

    init() {
        elements.addTruckBtn?.addEventListener('click', () => this.openAddModal());
        elements.addTruckForm?.addEventListener('submit', (e) => this.handleFormSubmit(e));
        this.listenForTrucks();
    }

    openAddModal() {
        this.currentTruckId = null;
        this.truckModal.open('Add New Truck');
    }

    listenForTrucks() {
        db.collection("trucks").onSnapshot(
            (snapshot) => {
                if (!elements.trucksGrid) return;
                elements.trucksGrid.innerHTML = '';

                if (snapshot.empty) {
                    elements.trucksGrid.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; color: #999;">No trucks found.</p>';
                    return;
                }

                snapshot.forEach((doc) => {
                    const truck = doc.data();
                    this.renderTruckCard(doc.id, truck);
                });
            },
            (error) => {
                console.error("Error loading trucks:", error);
            }
        );
    }

    renderTruckCard(truckId, truck) {
        const card = document.createElement('div');
        const statusClass = truck.status || 'available';
        
        // Add m-card and status border class
        card.className = `truck-card m-card status-${statusClass}-border`;

        const truckPic = truck.truckPictureUrl || 'https://via.placeholder.com/300x200';

        card.innerHTML = `
            <div class="card-img-container">
                <img src="${truckPic}" alt="${truck.brand} ${truck.model}">
                <span class="card-status status-${statusClass}">${statusClass}</span>
            </div>
            <div class="card-body">
                <h3>${truck.brand} ${truck.model}</h3>
                <div class="plate-number">${truck.truckId}</div>
                
                <div class="truck-stats">
                    <div class="stat">
                        <span class="label">Fuel</span>
                        <span class="val">${truck.fuelCapacity}L</span>
                    </div>
                    <div class="stat">
                        <span class="label">Consump.</span>
                        <span class="val">${truck.fuelConsumption}L</span>
                    </div>
                    <div class="stat">
                        <span class="label">Payload</span>
                        <span class="val">${truck.payloadCapacity}lb</span>
                    </div>
                </div>
            </div>
            <div class="card-actions">
                <button class="edit-btn">Edit</button>
                <button class="delete-btn">Delete</button>
            </div>
        `;

        card.querySelector('.edit-btn').addEventListener('click', () => this.openEditModal(truckId, truck));
        card.querySelector('.delete-btn').addEventListener('click', () => this.deleteTruck(truckId, truck));
        elements.trucksGrid.appendChild(card);
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(elements.addTruckForm);
        const truckData = {
            brand: formData.get('brand'),
            model: formData.get('model'),
            truckId: formData.get('truckId'),
            status: formData.get('status'),
            fuelCapacity: parseInt(formData.get('fuelCapacity')),
            fuelConsumption: parseFloat(formData.get('fuelConsumption')),
            payloadCapacity: parseInt(formData.get('payloadCapacity')),
        };

        try {
            if (this.currentTruckId) {
                if (this.fileUpload.file) {
                    truckData.truckPictureUrl = await this.fileUpload.upload(`trucks/${this.currentTruckId}/picture`);
                }
                await db.collection("trucks").doc(this.currentTruckId).update(truckData);
                alert("Truck updated successfully!");
            } else {
                if (this.fileUpload.file) {
                    const tempId = Date.now().toString();
                    truckData.truckPictureUrl = await this.fileUpload.upload(`trucks/${tempId}/picture`);
                }
                await db.collection("trucks").add(truckData);
                alert("Truck added successfully!");
            }
            this.truckModal.close();
            this.fileUpload.reset();
            this.currentTruckId = null;
        } catch (error) {
            console.error("Error saving truck:", error);
            alert(`Error: ${error.message}`);
        }
    }

    openEditModal(truckId, truck) {
        this.currentTruckId = truckId;
        this.truckModal.open('Edit Truck');
        this.truckModal.fillForm(truck);
        if (truck.truckPictureUrl) {
            this.fileUpload.setPreview(truck.truckPictureUrl);
        }
    }

    async deleteTruck(truckId, truck) {
        if (confirm(`Delete truck ${truck.brand} ${truck.model} (${truck.truckId})?`)) {
            try {
                await db.collection("trucks").doc(truckId).delete();
                alert("Truck deleted successfully!");
            } catch (error) {
                console.error("Error deleting truck:", error);
                alert("Failed to delete truck.");
            }
        }
    }
}

// Delivery Manager
class DeliveryManager {
    constructor() {
        this.deliveryModal = new ModalManager(elements.addDeliveryModal, elements.addDeliveryForm);
        this.currentDeliveryId = null;
        this.init();
    }

    init() {
        elements.addDeliveryBtn?.addEventListener('click', () => this.openAddModal());
        elements.addDeliveryForm?.addEventListener('submit', (e) => this.handleFormSubmit(e));
        this.loadDeliveries();
    }

    async openAddModal() {
        this.currentDeliveryId = null;
        await this.populateDropdowns();
        this.deliveryModal.open('Add Delivery');
        
        // Reset form to editable state for new delivery
        const form = elements.addDeliveryForm;
        if (form) {
            const inputs = form.querySelectorAll('input, select');
            inputs.forEach(input => {
                input.disabled = false;
                input.readOnly = false;
            });
        }
    }

    async populateDropdowns() {
        const driverSelect = elements.driverSelect;
        const truckSelect = elements.truckSelect;

        if (driverSelect) driverSelect.innerHTML = '<option value="">-- Select Driver --</option>';
        if (truckSelect) truckSelect.innerHTML = '<option value="">-- Select Truck --</option>';

        try {
            const driversSnap = await db.collection("drivers").where("status", "==", "available").get();
            driversSnap.forEach(doc => {
                const driver = doc.data();
                const firstName = driver.firstName || driver.firstname || '';
                const lastName = driver.lastName || driver.lastname || '';
                const fullName = `${firstName} ${lastName}`.trim();
                const option = document.createElement("option");
                option.value = doc.id;
                option.textContent = fullName;
                if (driverSelect) driverSelect.appendChild(option);
            });

            const trucksSnap = await db.collection("trucks").where("status", "==", "available").get();
            trucksSnap.forEach(doc => {
                const truck = doc.data();
                const option = document.createElement("option");
                option.value = doc.id;
                option.dataset.truckId = truck.truckId;
                option.textContent = `${truck.brand} ${truck.model} (${truck.truckId})`;
                if (truckSelect) truckSelect.appendChild(option);
            });

        } catch (error) {
            console.error("Error populating dropdowns:", error);
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(elements.addDeliveryForm);

        try {
            if (this.currentDeliveryId) {
                // EDIT MODE
                const newStatus = formData.get('status');
                const updatedData = {
                    status: newStatus
                };
                
                // If status is changed to 'delivered', add timestamp
                if (newStatus === 'delivered') {
                    updatedData.deliveredAt = firebase.firestore.FieldValue.serverTimestamp();
                }

                // 1. Update Delivery
                await db.collection("deliveries").doc(this.currentDeliveryId).update(updatedData);
                
                // 2. Update Driver and Truck Status based on new Delivery Status
                const deliveryDoc = await db.collection("deliveries").doc(this.currentDeliveryId).get();
                if (deliveryDoc.exists) {
                    const data = deliveryDoc.data();
                    const driverId = data.driver;
                    const truckId = data.truck;

                    let newDriverStatus = null;
                    let newTruckStatus = null;

                    if (newStatus === 'pending') {
                        newDriverStatus = 'pending';
                        newTruckStatus = 'operation';
                    } else if (newStatus === 'on-delivery') {
                        newDriverStatus = 'on-delivery';
                        newTruckStatus = 'operation';
                    } else if (newStatus === 'delivered') {
                        newDriverStatus = 'available';
                        newTruckStatus = 'available';
                    } else if (newStatus === 'cancelled') {
                        newDriverStatus = 'available';
                        newTruckStatus = 'available';
                    }

                    if (driverId && newDriverStatus) {
                        await db.collection("drivers").doc(driverId).update({ status: newDriverStatus });
                    }

                    if (truckId && newTruckStatus) {
                        await db.collection("trucks").doc(truckId).update({ status: newTruckStatus });
                    }
                }

                alert("Delivery status updated successfully!");
            } else {
                // ADD MODE
                const driverId = formData.get('driver');
                const truckId = formData.get('truck');
                
                if (!driverId || !truckId) {
                    alert("Please select both a driver and a truck.");
                    return;
                }

                const driverSelect = elements.driverSelect;
                const truckSelect = elements.truckSelect;
                const driverName = driverSelect.options[driverSelect.selectedIndex].text;
                const truckDocId = truckSelect.value;
                const truckDisplayId = truckSelect.options[truckSelect.selectedIndex].dataset.truckId;

                const deliveryData = {
                    driver: driverId,
                    driverName: driverName,
                    truck: truckDocId,
                    truckId: truckDisplayId,
                    product: formData.get('product'),
                    destination: formData.get('destination'),
                    eta: formData.get('eta'),
                    status: 'pending',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };

                // Update driver and truck status
                if (driverId) {
                    await db.collection("drivers").doc(driverId).update({ status: 'pending' });
                }
                if (truckDocId) {
                    await db.collection("trucks").doc(truckDocId).update({ status: 'operation' });
                }

                await db.collection("deliveries").add(deliveryData);
                alert("Delivery added successfully!");
            }
            
            this.deliveryModal.close();
            this.currentDeliveryId = null;
        } catch (error) {
            console.error("Error saving delivery:", error);
            alert("Failed to save delivery: " + error.message);
        }
    }

    loadDeliveries() {
        db.collection("deliveries").onSnapshot(
            (snapshot) => {
                elements.deliveryTables.forEach(tbody => tbody.innerHTML = '');
                if (snapshot.empty) {
                    elements.deliveryTables.forEach(tbody => {
                        tbody.innerHTML = '<tr><td colspan="7">No active deliveries found.</td></tr>';
                    });
                    return;
                }
                snapshot.forEach((doc) => {
                    elements.deliveryTables.forEach(tbody => {
                        this.renderDeliveryRow(tbody, doc.id, doc.data());
                    });
                });
            },
            (error) => {
                console.error("Error loading deliveries:", error);
            }
        );
    }

    renderDeliveryRow(tbody, docId, data) {
        const row = document.createElement('tr');
        const badgeClass = data.status === 'delivered' ? 'status-delivered' : 'status-on-delivery';

        row.innerHTML = `
            <td>${data.driverName}</td>
            <td>${data.truckId}</td>
            <td>${data.product}</td>
            <td>${data.destination}</td>
            <td><span class="status-badge ${badgeClass}">${(data.status || '').toUpperCase()}</span></td>
            <td>${data.eta}</td>
            <td>
                <button class="edit-btn">Edit</button>
                <button class="delete-btn">Delete</button>
            </td>
        `;

        row.querySelector('.edit-btn').addEventListener('click', () => this.openEditModal(docId, data));
        row.querySelector('.delete-btn').addEventListener('click', () => this.deleteDelivery(docId));
        tbody.appendChild(row);
    }

    async openEditModal(docId, data) {
        this.currentDeliveryId = docId;
        this.deliveryModal.open('Edit Delivery - Only Status Can Be Changed');
        
        // Make all fields read-only except status
        const form = elements.addDeliveryForm;
        if (form) {
            // Disable and set driver select
            const driverSelect = elements.driverSelect;
            if (driverSelect) {
                driverSelect.innerHTML = `<option value="${data.driver}">${data.driverName}</option>`;
                driverSelect.disabled = true;
            }
            
            // Disable and set truck select
            const truckSelect = elements.truckSelect;
            if (truckSelect) {
                truckSelect.innerHTML = `<option value="${data.truck}">${data.truckId}</option>`;
                truckSelect.disabled = true;
            }

            const productInput = form.elements['product'];
            if (productInput) {
                productInput.value = data.product;
                productInput.readOnly = true;
            }
            
            const destinationInput = form.elements['destination'];
            if (destinationInput) {
                destinationInput.value = data.destination;
                destinationInput.readOnly = true;
            }
            
            const etaInput = form.elements['eta'];
            if (etaInput) {
                etaInput.value = data.eta;
                etaInput.readOnly = true;
            }
            
            // Status remains editable
            const statusSelect = form.elements['status'];
            if (statusSelect) {
                statusSelect.value = data.status;
                statusSelect.disabled = false;
            }
        }
    }

    async deleteDelivery(docId) {
        if (confirm("Delete this delivery?")) {
            try {
                // 1. Get the delivery data first
                const deliveryDoc = await db.collection("deliveries").doc(docId).get();
                if (!deliveryDoc.exists) {
                    alert("Delivery not found!");
                    return;
                }
                const data = deliveryDoc.data();
                const status = data.status; 
                const driverId = data.driver;
                const truckId = data.truck;

                // 2. Determine new statuses based on delivery status
                let newDriverStatus = 'available';
                let newTruckStatus = 'available';

                // 3. Update Driver if exists
                if (driverId && newDriverStatus) {
                    await db.collection("drivers").doc(driverId).update({ status: newDriverStatus });
                }

                // 4. Update Truck if exists
                if (truckId && newTruckStatus) {
                    await db.collection("trucks").doc(truckId).update({ status: newTruckStatus });
                }

                // 5. Delete the delivery
                await db.collection("deliveries").doc(docId).delete();
                alert("Delivery deleted successfully! Associated resources updated.");

            } catch (e) {
                console.error("Error deleting delivery:", e);
                alert("Error deleting delivery: " + e.message);
            }
        }
    }
}

// History Reports Manager
class HistoryReportsManager {
    constructor() {
        this.init();
    }

    init() {
        elements.downloadExcelBtn?.addEventListener('click', () => this.downloadHistoryAsExcel());
        this.listenForHistory();
    }

    listenForHistory() {
        db.collection("deliveries")
            .where("status", "==", "delivered")
            .onSnapshot((snapshot) => {
                const tbody = document.querySelector('.history-table tbody');
                if (!tbody) return;
                tbody.innerHTML = '';
                
                const deliveries = [];
                snapshot.forEach(doc => deliveries.push(doc.data()));
                
                // Sort by deliveredAt descending (newest first)
                deliveries.sort((a, b) => {
                    const dateA = a.deliveredAt ? a.deliveredAt.toMillis() : 0;
                    const dateB = b.deliveredAt ? b.deliveredAt.toMillis() : 0;
                    return dateB - dateA;
                });

                deliveries.forEach(data => {
                    const row = document.createElement('tr');
                    let dateStr = 'N/A';
                    if (data.deliveredAt) {
                        dateStr = new Date(data.deliveredAt.toDate()).toLocaleDateString();
                    } else if (data.createdAt) {
                        dateStr = new Date(data.createdAt.toDate()).toLocaleDateString();
                    } else {
                        dateStr = new Date().toLocaleDateString();
                    }

                    row.innerHTML = `
                        <td>${dateStr}</td>
                        <td>${data.driverName || 'N/A'}</td>
                        <td>${data.truckId || 'N/A'}</td>
                        <td>${data.product || 'N/A'}</td>
                        <td>${data.destination || 'N/A'}</td>
                        <td><span class="status-badge status-delivered">DELIVERED</span></td>
                    `;
                    tbody.appendChild(row);
                });
            });
    }

    downloadHistoryAsExcel() {
        const table = document.querySelector('.history-table');
        if (!table) {
            alert("History table not found.");
            return;
        }
        const wb = XLSX.utils.table_to_book(table, { sheet: "Delivery History" });
        XLSX.writeFile(wb, "delivery_history.xlsx");
        alert('History report downloaded!');
    }
}

// Driver Request Manager
class DriverRequestManager {
    constructor() {
        this.requestsModal = new ModalManager(document.getElementById('driverRequestsModal'), null);
        this.manualAddBtn = document.getElementById('manualAddDriverBtn');
        this.requestsList = document.getElementById('driverRequestsList');
        this.init();
    }

    init() {
        // Override the add driver button to open requests modal
        if (elements.addDriverBtn) {
            elements.addDriverBtn.onclick = (e) => {
                e.preventDefault();
                this.openRequestsModal();
            };
        }

        // Handle manual add button inside the modal
        if (this.manualAddBtn) {
            this.manualAddBtn.onclick = () => {
                this.requestsModal.close();
                if (window.app && window.app.driverManager) {
                    window.app.driverManager.openAddModal();
                }
            };
        }

        this.listenForRequests();
    }

    openRequestsModal() {
        this.requestsModal.open();
    }

    listenForRequests() {
        db.collection("drivers")
            .where("status", "==", "waiting_approval")
            .onSnapshot((snapshot) => {
                this.renderRequests(snapshot);
            }, (error) => {
                console.error("Error listening for driver requests:", error);
            });
    }

    renderRequests(snapshot) {
        if (!this.requestsList) return;
        this.requestsList.innerHTML = '';

        if (snapshot.empty) {
            this.requestsList.innerHTML = '<p style="text-align:center; color:#bbb;">No pending requests.</p>';
            return;
        }

        snapshot.forEach(doc => {
            const driver = doc.data();
            const card = document.createElement('div');
            card.className = 'request-card';
            
            const name = `${driver.firstName || ''} ${driver.lastName || ''}`;
            const profilePic = driver.profilePicture || 'https://via.placeholder.com/50';

            card.innerHTML = `
                <div class="request-info">
                    <img src="${profilePic}" alt="${name}">
                    <div class="request-details">
                        <h3>${name}</h3>
                        <p>${driver.email}</p>
                    </div>
                </div>
                <div class="request-actions">
                    <button class="accept-btn">Accept</button>
                    <button class="decline-btn">Decline</button>
                </div>
            `;

            card.querySelector('.accept-btn').addEventListener('click', () => this.acceptDriver(doc.id, driver));
            card.querySelector('.decline-btn').addEventListener('click', () => this.declineDriver(doc.id, driver));

            this.requestsList.appendChild(card);
        });
    }

    async acceptDriver(docId, driver) {
        if (confirm(`Accept ${driver.firstName}?`)) {
            try {
                await db.collection("drivers").doc(docId).update({
                    status: 'available'
                });
                alert("Driver accepted!");
            } catch (error) {
                console.error("Error accepting driver:", error);
                alert("Error accepting driver.");
            }
        }
    }

    async declineDriver(docId, driver) {
        if (confirm(`Decline ${driver.firstName}?`)) {
            try {
                await db.collection("drivers").doc(docId).update({
                    status: 'declined'
                });
                alert("Driver declined.");
            } catch (error) {
                console.error("Error declining driver:", error);
                alert("Error declining driver.");
            }
        }
    }
}

// -----------------------------------------------------------------
// 6. INITIALIZE APPLICATION
// -----------------------------------------------------------------
window.app = {};
document.addEventListener('DOMContentLoaded', () => {
    window.app.navigation = new Navigation();
    window.app.dashboardStatusManager = new DashboardStatusManager();
    window.app.driverManager = new DriverManager();
    window.app.truckManager = new TruckManager();
    window.app.deliveryManager = new DeliveryManager();
    window.app.historyReportsManager = new HistoryReportsManager();
    
    // Initialize Request Manager
    window.app.driverRequestManager = new DriverRequestManager();

    // Logout Logic
    const logoutBtn = document.querySelector('.logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            auth.signOut().then(() => {
                console.log("User signed out.");
                window.location.href = "index.html";
            }).catch((error) => {
                console.error("Logout Error:", error);
                alert("Logout failed.");
            });
        });
    }
});