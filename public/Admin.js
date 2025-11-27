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

// -----------------------------------------------------------------
// 2. ELEMENT & STATE MANAGEMENT
// -----------------------------------------------------------------

// DOM Elements
const elements = {
    // Navigation
    dashboardBtn: document.getElementById('dashboardBtn'),
    driversBtn: document.getElementById('driversBtn'),
    trucksBtn: document.getElementById('trucksBtn'),
    deliveriesBtn: document.getElementById('deliveriesBtn'),
    historyReportsBtn: document.getElementById('history_reportsBtn'),

    // Sections
    dashboardSection: document.getElementById('dashboardSection'),
    driversSection: document.getElementById('driversSection'),
    trucksSection: document.getElementById('trucksSection'),
    deliveriesSection: document.getElementById('deliveriesSection'),
    historyReportsSection: document.getElementById('history_reportsSection'),

    // Header
    mainTitle: document.getElementById('mainTitle'),
    userFirstName: document.getElementById('userFirstName'),
    userLastName: document.getElementById('userLastName'),

    // Drivers
    driversGrid: document.getElementById('driversGrid'),
    addDriverModal: document.getElementById('addDriverModal'),
    addDriverForm: document.getElementById('addDriverForm'),

    // Trucks
    trucksGrid: document.getElementById('trucksGrid'),
    addTruckBtn: document.getElementById('addTruckBtn'),
    addTruckModal: document.getElementById('addTruckModal'),
    addTruckForm: document.getElementById('addTruckForm'),

    // Deliveries
    deliveryTables: document.querySelectorAll('.deliveries-table tbody'),
    addDeliveryBtn: document.getElementById('addDeliveryBtn'),
    addDeliveryModal: document.getElementById('addDeliveryModal'),
    addDeliveryForm: document.getElementById('addDeliveryForm'),
    driverSelect: document.getElementById('driverSelect'),
    truckSelect: document.getElementById('truckSelect'),

    // History Reports
    downloadExcelBtn: document.getElementById('downloadExcelBtn'),

    // File uploads
    profilePictureInput: document.getElementById('profilePicture'),
    picturePreview: document.getElementById('picturePreview'),
    fileName: document.getElementById('fileName'),

    truckPictureInput: document.getElementById('truckPicture'),
    truckPicturePreview: document.getElementById('truckPicturePreview'),
    truckFileName: document.getElementById('truckFileName'),
};

// -----------------------------------------------------------------
// 3. AUTH & HELPERS
// -----------------------------------------------------------------

// AUTH GUARD
auth.onAuthStateChanged((user) => {
    if (!user) {
        window.location.replace("index.html");
    } else {
        db.collection("users").doc(user.uid).get()
            .then((doc) => {
                if (doc.exists && doc.data().role === "admin") {
                    if (elements.userFirstName) elements.userFirstName.textContent = doc.data().firstName;
                    if (elements.userLastName) elements.userLastName.textContent = doc.data().lastName;
                } else {
                    window.location.replace("index.html");
                }
            })
            .catch(() => {
                window.location.replace("index.html");
            });
    }
});

// Logout
document.querySelector('.logout')?.addEventListener('click', (e) => {
    e.preventDefault();
    auth.signOut().then(() => {
        window.location.replace("index.html");
    });
});

// -----------------------------------------------------------------
// 4. HELPER CLASSES
// -----------------------------------------------------------------

// Modal Manager
class ModalManager {
    constructor(modalElement, formElement) {
        this.modal = modalElement;
        this.form = formElement;
        this.closeBtn = this.modal?.querySelector('.close-btn');
        this.cancelBtn = this.modal?.querySelector('.cancel-btn, #cancelBtn');
        this.setupListeners();
    }

    setupListeners() {
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        window.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });
    }

    open(title = '') {
        if (!this.modal) return;
        if (title) {
            const titleEl = this.modal.querySelector('h2, h3');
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
        if (!this.preview) return;
        let img = this.preview.querySelector('img');
        if (!img) {
            img = document.createElement('img');
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            this.preview.appendChild(img);
        }
        img.src = src;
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
// -----------------------------------------------------------------
// 5. MAIN APPLICATION CLASSES
// -----------------------------------------------------------------

// Navigation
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

// Dashboard Status Manager
class DashboardStatusManager {
    constructor() {
        this.init();
    }

    init() {
        this.listenForDriverStatus();
        this.listenForVehicleStatus();
    }

    listenForDriverStatus() {
        db.collection("drivers").onSnapshot(
            (snapshot) => {
                const available = [];
                const onDelivery = [];

                snapshot.forEach((doc) => {
                    const driver = doc.data();
                    const driverInfo = {
                        name: `${driver.firstName || driver.firstname || ''} ${driver.lastName || driver.lastname || ''}`.trim(),
                        status: driver.status
                    };

                    if (driver.status === 'available') {
                        available.push(driverInfo);
                    } else if (driver.status === 'on-duty' || driver.status === 'on_delivery' || driver.status === 'on-delivery') {
                        onDelivery.push(driverInfo);
                    }
                });

                this.updateDriverStatus(available, onDelivery);
            },
            (error) => {
                console.error("Error listening to driver status:", error);
            }
        );
    }

    updateDriverStatus(available, onDelivery) {
        const availableCount = document.getElementById('driverAvailableCount');
        const onDeliveryCount = document.getElementById('driverOnDeliveryCount');

        if (availableCount) availableCount.textContent = available.length;
        if (onDeliveryCount) onDeliveryCount.textContent = onDelivery.length;

        const availableList = document.getElementById('driverAvailableList');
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
                if (this.fileUpload.file) {
                    driverData.profilePictureUrl = await this.fileUpload.upload(`drivers/${this.currentDriverId}/profile`);
                }
                await db.collection("drivers").doc(this.currentDriverId).update(driverData);
                alert("Driver updated successfully!");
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

        const driverSelect = elements.driverSelect;
        const selectedDriver = driverSelect.options[driverSelect.selectedIndex];
        const driverId = selectedDriver.value;
        const driverName = selectedDriver.text;

        const truckSelect = elements.truckSelect;
        const selectedTruck = truckSelect.options[truckSelect.selectedIndex];
        const truckDocId = selectedTruck.value;
        const truckDisplayId = selectedTruck.dataset.truckId || truckDocId;

        const deliveryData = {
            driver: driverId,
            driverName: driverName,
            truck: truckDocId,
            truckId: truckDisplayId,
            product: formData.get('product'),
            destination: formData.get('destination'),
            status: formData.get('status'),
            eta: formData.get('eta'),
        };

        try {
            if (driverId) {
               await db.collection("drivers").doc(driverId).update({ status: 'on-delivery' });
            }
            if (truckDocId) {
                await db.collection("trucks").doc(truckDocId).update({ status: 'operation' });
            }

            if (this.currentDeliveryId) {
                await db.collection("deliveries").doc(this.currentDeliveryId).update(deliveryData);
                alert("Delivery updated successfully!");
            } else {
                deliveryData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
                await db.collection("deliveries").add(deliveryData);
                alert("Delivery added successfully!");
            }
            this.deliveryModal.close();
            this.currentDeliveryId = null;
        } catch (error) {
            console.error("Error saving delivery:", error);
            alert("Failed to save delivery.");
        }
    }

    loadDeliveries() {
        db.collection("deliveries").onSnapshot(
            (snapshot) => {
                const tbody = document.querySelector('#deliveriesSection .deliveries-table tbody');
                if (!tbody) return;

                tbody.innerHTML = '';

                snapshot.forEach((doc) => {
                    const data = doc.data();
                    this.renderDeliveryRow(tbody, doc.id, data);
                });
            },
            (error) => {
                console.error("Error loading deliveries:", error);
            }
        );
    }

    renderDeliveryRow(tbody, docId, data) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${data.driverName}</td>
            <td>${data.truckId}</td>
            <td>${data.product}</td>
            <td>${data.destination}</td>
            <td>${data.status}</td>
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
        await this.populateDropdowns();
        this.deliveryModal.open('Edit Delivery');
        this.deliveryModal.fillForm(data);
    }

    async deleteDelivery(docId) {
        if (confirm("Delete this delivery?")) {
            try {
                await db.collection("deliveries").doc(docId).delete();
                alert("Delivery deleted successfully!");
            } catch (e) {
                console.error(e);
                alert("Error deleting delivery");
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

// -----------------------------------------------------------------
// 6. INITIALIZE APPLICATION
// -----------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    new Navigation();
    new DashboardStatusManager();
    new DriverManager();
    new TruckManager();
    new DeliveryManager();
    new HistoryReportsManager();
});