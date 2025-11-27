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
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();
const auth = firebase.auth();
const storage = firebase.storage();

// -----------------------------------------------------------------
// 2. ELEMENT & STATE MANAGEMENT
// -----------------------------------------------------------------

// Helper to safely get elements even if DOM isn't fully ready initially
const getElement = (id) => document.getElementById(id);

// -----------------------------------------------------------------
// 3. NAVIGATION MANAGER
// -----------------------------------------------------------------
class Navigation {
    constructor() {
        this.buttons = {
            dashboard: getElement('dashboardBtn'),
            drivers: getElement('driversBtn'),
            trucks: getElement('trucksBtn'),
            deliveries: getElement('deliveriesBtn'),
            history: getElement('history_reportsBtn')
        };

        this.sections = {
            dashboard: getElement('dashboardSection'),
            drivers: getElement('driversSection'),
            trucks: getElement('trucksSection'),
            deliveries: getElement('deliveriesSection'),
            history: getElement('history_reportsSection')
        };

        this.init();
    }

    init() {
        // Add click listeners to all nav buttons
        Object.keys(this.buttons).forEach(key => {
            const btn = this.buttons[key];
            if (btn) {
                btn.addEventListener('click', () => this.switchTab(key));
            }
        });
    }

    switchTab(activeKey) {
        // 1. Update Buttons
        Object.values(this.buttons).forEach(btn => btn?.classList.remove('active'));
        this.buttons[activeKey]?.classList.add('active');

        // 2. Update Sections
        Object.values(this.sections).forEach(sec => sec?.classList.add('hidden'));
        const activeSection = this.sections[activeKey];
        if (activeSection) activeSection.classList.remove('hidden');
    }
}

// -----------------------------------------------------------------
// 4. MODAL MANAGER (Handles Popups)
// -----------------------------------------------------------------
class Modal {
    constructor(modalId, formId) {
        this.modal = getElement(modalId);
        this.form = getElement(formId);
        this.closeBtn = this.modal?.querySelector('.close-btn');
        this.cancelBtn = this.modal?.querySelector('.cancel-btn');
        
        this.init();
    }

    init() {
        if (!this.modal) return;

        // Close events
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        window.addEventListener('click', (e) => {
            if (e.target === this.modal) this.close();
        });
    }

    open(title = null) {
        if (title && this.modal.querySelector('h2')) {
            this.modal.querySelector('h2').textContent = title;
        }
        this.modal.classList.remove('hidden');
    }

    close() {
        this.modal.classList.add('hidden');
        this.form.reset();
        // Clear hidden ID fields if any
        const idInput = this.form.querySelector('input[name="docId"]');
        if (idInput) idInput.remove();
        
        // Clear previews
        const previews = this.form.querySelectorAll('.preview-box');
        previews.forEach(p => p.innerHTML = '');
    }

    fillForm(data) {
        // Add a hidden input for the ID so we know we are editing
        let idInput = this.form.querySelector('input[name="docId"]');
        if (!idInput) {
            idInput = document.createElement('input');
            idInput.type = 'hidden';
            idInput.name = 'docId';
            this.form.appendChild(idInput);
        }
        idInput.value = data.id;

        // Loop through data and fill inputs
        for (const [key, value] of Object.entries(data)) {
            const input = this.form.querySelector(`[name="${key}"]`);
            if (input) input.value = value;
        }
    }
}

// -----------------------------------------------------------------
// 5. DATA MANAGERS (Drivers, Trucks, Deliveries)
// -----------------------------------------------------------------

/* --- DRIVER MANAGER (UPDATED FOR GRID) --- */
class DriverManager {
    constructor() {
        this.addBtn = getElement('addDriverBtn');
        this.modal = new Modal('addDriverModal', 'addDriverForm');
        this.init();
    }

    init() {
        // 1. Listen for Add Button
        this.addBtn?.addEventListener('click', () => this.modal.open('Add New Driver'));

        // 2. Listen for Form Submit
        this.modal.form?.addEventListener('submit', (e) => this.handleFormSubmit(e));

        // 3. Real-time Data Listener
        db.collection("drivers").onSnapshot(snapshot => {
            const drivers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.renderDrivers(drivers);
        });
    }

    renderDrivers(drivers) {
        const container = getElement('driversGrid');
        if (!container) return; // Guard clause
        container.innerHTML = '';

        drivers.forEach(driver => {
            const imgSrc = driver.profilePic || 'https://via.placeholder.com/150?text=Driver';
            const status = driver.status || 'available';
            const statusClass = 'status-' + status.toLowerCase().replace(' ', '-');

            const card = document.createElement('div');
            // Add CSS classes for Card + Status Border
            card.className = `m-card driver-card ${statusClass}-border`;
            
            card.innerHTML = `
                <div class="card-header-img">
                    <img src="${imgSrc}" alt="Driver">
                    <span class="card-status ${statusClass}">${status}</span>
                </div>
                <div class="card-body">
                    <h3>${driver.firstName} ${driver.lastName}</h3>
                    <p class="sub-text">License: ${driver.license || 'N/A'}</p>
                    <div class="card-info">
                        <span>📞 ${driver.contact || 'N/A'}</span>
                        <span>📧 ${driver.email || 'N/A'}</span>
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn-icon btn-edit" data-id="${driver.id}">Edit</button>
                    <button class="btn-icon btn-delete" data-id="${driver.id}">Delete</button>
                </div>
            `;

            // Attach event listeners to buttons
            card.querySelector('.btn-edit').addEventListener('click', () => this.editDriver(driver));
            card.querySelector('.btn-delete').addEventListener('click', () => this.deleteDriver(driver.id));

            container.appendChild(card);
        });
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData.entries());
        const docId = data.docId; // If editing
        delete data.docId; // Don't save ID to DB

        // Handle Image Upload (Simplified)
        const fileInput = document.getElementById('profilePicture');
        if (fileInput.files.length > 0) {
            // In a real app, upload to Storage and get URL. 
            // For now, we create a fake local URL or skip.
            // data.profilePic = await uploadImage(fileInput.files[0]);
            console.log("Image upload would happen here");
        }

        try {
            if (docId) {
                await db.collection("drivers").doc(docId).update(data);
                alert("Driver updated!");
            } else {
                await db.collection("drivers").add(data);
                alert("Driver added!");
            }
            this.modal.close();
        } catch (err) {
            console.error(err);
            alert("Error saving driver: " + err.message);
        }
    }

    editDriver(driverData) {
        this.modal.open('Edit Driver');
        this.modal.fillForm(driverData);
    }

    async deleteDriver(id) {
        if (confirm("Are you sure you want to delete this driver?")) {
            await db.collection("drivers").doc(id).delete();
        }
    }
}

/* --- TRUCK MANAGER (UPDATED FOR GRID) --- */
class TruckManager {
    constructor() {
        this.addBtn = getElement('addTruckBtn');
        this.modal = new Modal('addTruckModal', 'addTruckForm');
        this.init();
    }

    init() {
        this.addBtn?.addEventListener('click', () => this.modal.open('Add New Truck'));
        this.modal.form?.addEventListener('submit', (e) => this.handleFormSubmit(e));

        db.collection("trucks").onSnapshot(snapshot => {
            const trucks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.renderTrucks(trucks);
        });
    }

    renderTrucks(trucks) {
        const container = getElement('trucksGrid');
        if (!container) return;
        container.innerHTML = '';

        trucks.forEach(truck => {
            const imgSrc = truck.truckPic || 'https://via.placeholder.com/300x150?text=Truck';
            const status = truck.status || 'available';
            const statusClass = 'status-' + status.toLowerCase().replace(' ', '-');

            const card = document.createElement('div');
            card.className = `m-card truck-card ${statusClass}-border`;

            card.innerHTML = `
                <div class="card-img-container">
                    <img src="${imgSrc}" alt="Truck">
                    <span class="card-status-overlay ${statusClass}">${status}</span>
                </div>
                <div class="card-body">
                    <h3>${truck.brand} ${truck.model}</h3>
                    <p class="plate-number">${truck.truckId}</p>
                    <div class="truck-stats">
                        <div class="stat">
                            <span class="label">Payload</span>
                            <span class="val">${truck.payloadCapacity || 0} lb</span>
                        </div>
                        <div class="stat">
                            <span class="label">Fuel</span>
                            <span class="val">${truck.fuelCapacity || 0} L</span>
                        </div>
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn-icon btn-edit" data-id="${truck.id}">Edit</button>
                    <button class="btn-icon btn-delete" data-id="${truck.id}">Delete</button>
                </div>
            `;

            card.querySelector('.btn-edit').addEventListener('click', () => this.editTruck(truck));
            card.querySelector('.btn-delete').addEventListener('click', () => this.deleteTruck(truck.id));

            container.appendChild(card);
        });
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData.entries());
        const docId = data.docId;
        delete data.docId;

        try {
            if (docId) {
                await db.collection("trucks").doc(docId).update(data);
                alert("Truck updated!");
            } else {
                await db.collection("trucks").add(data);
                alert("Truck added!");
            }
            this.modal.close();
        } catch (err) {
            console.error(err);
            alert("Error saving truck.");
        }
    }

    editTruck(data) {
        this.modal.open('Edit Truck');
        this.modal.fillForm(data);
    }

    async deleteTruck(id) {
        if (confirm("Delete this truck?")) {
            await db.collection("trucks").doc(id).delete();
        }
    }
}

/* --- DELIVERY MANAGER --- */
class DeliveryManager {
    constructor() {
        this.addBtn = getElement('addDeliveryBtn');
        this.modal = new Modal('addDeliveryModal', 'addDeliveryForm');
        this.init();
    }

    init() {
        this.addBtn?.addEventListener('click', () => {
            this.populateDropdowns();
            this.modal.open('Create Delivery');
        });

        this.modal.form?.addEventListener('submit', (e) => this.handleFormSubmit(e));

        // Real-time listener for Deliveries Table
        db.collection("deliveries").onSnapshot(snapshot => {
            const deliveries = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.renderDeliveries(deliveries);
        });
    }

    async populateDropdowns() {
        const driverSelect = getElement('driverSelect');
        const truckSelect = getElement('truckSelect');
        
        // Clear previous options
        driverSelect.innerHTML = '';
        truckSelect.innerHTML = '';

        // Fetch Available Drivers
        const driversSnap = await db.collection('drivers').where('status', '==', 'available').get();
        driversSnap.forEach(doc => {
            const d = doc.data();
            const opt = document.createElement('option');
            opt.value = doc.id;
            opt.textContent = `${d.firstName} ${d.lastName}`;
            driverSelect.appendChild(opt);
        });

        // Fetch Available Trucks
        const trucksSnap = await db.collection('trucks').where('status', '==', 'available').get();
        trucksSnap.forEach(doc => {
            const t = doc.data();
            const opt = document.createElement('option');
            opt.value = doc.id;
            opt.textContent = `${t.brand} ${t.model} (${t.truckId})`;
            truckSelect.appendChild(opt);
        });
    }

    renderDeliveries(deliveries) {
        // Target BOTH the dashboard summary table and the main delivery management table
        const dashboardTableBody = document.getElementById('activeDeliveriesList');
        const managementTableBody = document.querySelector('#deliveriesSection .deliveries-table tbody');

        // Helper to generate Row HTML
        const createRow = (d, isManagement) => {
            const statusClass = 'status-' + (d.status || 'pending').toLowerCase().replace(' ', '-');
            let html = `
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <img src="https://via.placeholder.com/40" class="table-img" style="width:30px;height:30px;">
                        ${d.driverName || 'Unknown'}
                    </div>
                </td>
                <td>${d.truckInfo || 'Unknown'}</td>
                <td>${d.product}</td>
                <td>${d.destination}</td>
                <td><span class="status-badge ${statusClass}">${d.status}</span></td>
                <td>${d.eta}</td>
            `;
            
            if (isManagement) {
                html += `
                    <td class="actions-cell">
                        <button class="btn-icon btn-edit" data-id="${d.id}">Edit</button>
                        <button class="btn-icon btn-delete" data-id="${d.id}">Delete</button>
                    </td>
                `;
            }
            return html;
        };

        // Render Dashboard Table (Slice to show only top 5 recent)
        if (dashboardTableBody) {
            dashboardTableBody.innerHTML = '';
            deliveries.slice(0, 5).forEach(d => {
                const tr = document.createElement('tr');
                tr.innerHTML = createRow(d, false);
                dashboardTableBody.appendChild(tr);
            });
        }

        // Render Full Management Table
        if (managementTableBody) {
            managementTableBody.innerHTML = '';
            deliveries.forEach(d => {
                const tr = document.createElement('tr');
                tr.innerHTML = createRow(d, true);
                
                // Attach event listeners for Edit/Delete
                tr.querySelector('.btn-edit').addEventListener('click', () => this.editDelivery(d));
                tr.querySelector('.btn-delete').addEventListener('click', () => this.deleteDelivery(d.id));
                
                managementTableBody.appendChild(tr);
            });
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        
        // Get names for selected IDs to store denormalized data
        const driverSelect = getElement('driverSelect');
        const truckSelect = getElement('truckSelect');
        const driverName = driverSelect.options[driverSelect.selectedIndex].text;
        const truckInfo = truckSelect.options[truckSelect.selectedIndex].text;

        const data = {
            driverId: driverSelect.value,
            driverName: driverName,
            truckId: truckSelect.value,
            truckInfo: truckInfo,
            product: formData.get('product'),
            destination: formData.get('destination'),
            eta: formData.get('eta'),
            status: formData.get('status'),
            date: new Date().toISOString()
        };

        try {
            // 1. Add Delivery
            await db.collection("deliveries").add(data);

            // 2. Update Driver Status to "on-delivery"
            await db.collection("drivers").doc(data.driverId).update({ status: 'on-delivery' });
            
            // 3. Update Truck Status to "operation"
            await db.collection("trucks").doc(data.truckId).update({ status: 'operation' });

            alert("Delivery Created Successfully!");
            this.modal.close();
        } catch (error) {
            console.error(error);
            alert("Error creating delivery");
        }
    }

    editDelivery(data) {
        // Populating dropdowns might be tricky in edit mode async, 
        // strictly for this demo we just open the modal
        this.modal.open('Edit Delivery (Read-Only ID)');
        this.modal.fillForm(data);
    }

    async deleteDelivery(id) {
        if(confirm('Delete delivery?')) {
            await db.collection('deliveries').doc(id).delete();
        }
    }
}

/* --- DASHBOARD STATUS MANAGER --- */
class DashboardStatusManager {
    constructor() {
        this.init();
    }
    
    init() {
        // Listen to Drivers
        db.collection('drivers').onSnapshot(snap => {
            let available = 0, onDelivery = 0;
            const availList = getElement('driverAvailableList');
            const delivList = getElement('driverOnDeliveryList');
            
            if(availList) availList.innerHTML = '';
            if(delivList) delivList.innerHTML = '';

            snap.forEach(doc => {
                const d = doc.data();
                const html = this.createStatusItem(d.firstName + ' ' + d.lastName, d.status);
                
                if (d.status === 'available') {
                    available++;
                    if(availList) availList.innerHTML += html;
                } else if (d.status === 'on-delivery' || d.status === 'on-duty') {
                    onDelivery++;
                    if(delivList) delivList.innerHTML += html;
                }
            });

            if(getElement('driverAvailableCount')) getElement('driverAvailableCount').innerText = available;
            if(getElement('driverOnDeliveryCount')) getElement('driverOnDeliveryCount').innerText = onDelivery;
        });

        // Listen to Trucks (Similar logic)
        // ... (You can expand this similarly for trucks) ...
    }

    createStatusItem(name, status) {
        const statusClass = (status || '').toLowerCase().replace(' ', '_'); // CSS safe
        return `
            <div class="status-item ${statusClass}">
                 <span class="status-text">${name}</span>
                 <span class="${statusClass}-dot"></span>
            </div>
        `;
    }
}

// -----------------------------------------------------------------
// 6. INITIALIZE APPLICATION (RUNS LAST)
// -----------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    // 1. Setup Nav
    new Navigation();

    // 2. Setup Managers
    const driverManager = new DriverManager();
    const truckManager = new TruckManager();
    const deliveryManager = new DeliveryManager();
    new DashboardStatusManager();

    // Make managers global if needed for inline onclicks (though we used addEventListener mostly)
    window.driverManager = driverManager;
    window.truckManager = truckManager;
});