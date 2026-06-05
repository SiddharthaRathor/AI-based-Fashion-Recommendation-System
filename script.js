// Configuration
const API_BASE_URL = 'http://localhost:8000/api/v1';

// Global state
let currentUser = null;
let currentPage = 1;
let productsPerPage = 12;
let allProducts = [];
let allUsers = [];
let filteredProducts = [];



// DOM Elements
const elements = {
    userSelect: document.getElementById('userSelect'),
    getRecommendationsBtn: document.getElementById('getRecommendationsBtn'),
    categoryFilter: document.getElementById('categoryFilter'),
    searchInput: document.getElementById('searchInput'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    productsGrid: document.getElementById('productsGrid'),
    recommendationsGrid: document.getElementById('recommendationsGrid'),
    recommendationsTitle: document.getElementById('recommendationsTitle'),
    collaborativeBtn: document.getElementById('collaborativeBtn'),
    hybridBtn: document.getElementById('hybridBtn'),
    similarModal: document.getElementById('similarModal'),
    similarProductsGrid: document.getElementById('similarProductsGrid'),
    modalTitle: document.getElementById('modalTitle'),
    loadingSpinner: document.getElementById('loadingSpinner'),
    toastContainer: document.getElementById('toastContainer'),
    prevPage: document.getElementById('prevPage'),
    nextPage: document.getElementById('nextPage'),
    pageInfo: document.getElementById('pageInfo'),
    closeModal: document.querySelector('.close')
};

// Utility Functions
function showLoading() {
    elements.loadingSpinner.style.display = 'flex';
}

function hideLoading() {
    elements.loadingSpinner.style.display = 'none';
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    elements.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

async function apiCall(endpoint, options = {}) {
    try {
        showLoading();
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('API call failed:', error);
        showToast(`Error: ${error.message}`, 'error');
        throw error;
    } finally {
        hideLoading();
    }
}

// Data Loading Functions
async function loadUsers() {
    try {
        const data = await apiCall('/users');
        allUsers = data.users;
        
        elements.userSelect.innerHTML = '<option value="">Choose a user...</option>';
        allUsers.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = `${user.name} (${user.email})`;
            elements.userSelect.appendChild(option);
        });
    } catch (error) {
        showToast('Failed to load users', 'error');
    }
}

async function loadProducts() {
    try {
        const data = await apiCall('/products?limit=1000');
        allProducts = data.products;
        filteredProducts = [...allProducts];
        
        displayProducts();
        loadCategories();
    } catch (error) {
        showToast('Failed to load products', 'error');
    }
}

async function loadCategories() {
    try {
        const data = await apiCall('/categories');
        
        elements.categoryFilter.innerHTML = '<option value="">All Categories</option>';
        data.categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
            elements.categoryFilter.appendChild(option);
        });
    } catch (error) {
        showToast('Failed to load categories', 'error');
    }
}

// Display Functions
function createProductCard(product, isRecommendation = false) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.setAttribute('data-product-id', product.id || product.product_id);
    
    const productId = product.id || product.product_id;
    const imageUrl = product.image_path ? `/static/images/${product.image_path}` : null;
    
    card.innerHTML = `
        <div class="product-image">
            ${imageUrl ? 
                `<img src="${imageUrl}" alt="${product.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                 <div style="display:none; width:100%; height:100%; align-items:center; justify-content:center; font-size:3rem; color:#9e9e9e;">
                     <i class="fas fa-image"></i>
                 </div>` : 
                '<i class="fas fa-image"></i>'
            }
        </div>
        <div class="product-info">
            <h4 class="product-name">${product.name}</h4>
            <p class="product-description">${product.description || ''}</p>
            <div class="product-details">
                <span class="product-price">$${parseFloat(product.price).toFixed(2)}</span>
                <span class="product-category">${product.category}</span>
            </div>
            ${isRecommendation && product.recommendation_score ? 
                `<div>Score: <span class="recommendation-score">${product.recommendation_score}</span></div>` : ''
            }
            <div class="product-actions">
                <button class="btn btn-small btn-outline" onclick="showSimilarProducts(${productId})">
                    <i class="fas fa-search"></i>
                    Similar Items
                </button>
            </div>
        </div>
    `;
    
    return card;
}

function displayProducts() {
    const startIndex = (currentPage - 1) * productsPerPage;
    const endIndex = startIndex + productsPerPage;
    const productsToShow = filteredProducts.slice(startIndex, endIndex);
    
    elements.productsGrid.innerHTML = '';
    
    if (productsToShow.length === 0) {
        elements.productsGrid.innerHTML = '<p>No products found.</p>';
        return;
    }
    
    productsToShow.forEach(product => {
        const card = createProductCard(product);
        elements.productsGrid.appendChild(card);
    });
    
    updatePagination();
}

function updatePagination() {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    
    elements.pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
    elements.prevPage.disabled = currentPage === 1;
    elements.nextPage.disabled = currentPage === totalPages;
}

function displayRecommendations(recommendations, title) {
    elements.recommendationsTitle.textContent = title;
    elements.recommendationsGrid.innerHTML = '';
    
    if (recommendations.length === 0) {
        elements.recommendationsGrid.innerHTML = '<p>No recommendations available.</p>';
        return;
    }

    
    recommendations.forEach(product => {
        const card = createProductCard(product, true);
        elements.recommendationsGrid.appendChild(card);
    });
    
    // Scroll to recommendations section
    document.getElementById('recommendations').scrollIntoView({ behavior: 'smooth' });
}

// API Functions
async function getUserRecommendations(userId, type = 'collaborative') {
    try {
        const endpoint = type === 'hybrid' ? `/hybrid/${userId}` : `/recommend/${userId}`;
        const data = await apiCall(endpoint);
        
        const title = type === 'hybrid' ? 
            `Hybrid Recommendations for ${getCurrentUserName()}` : 
            `Collaborative Filtering Recommendations for ${getCurrentUserName()}`;
            
        displayRecommendations(data.recommendations, title);
        showToast(`Loaded ${data.recommendations.length} recommendations`);
    } catch (error) {
        showToast('Failed to load recommendations', 'error');
    }
}

async function showSimilarProducts(productId) {
    try {
        const data = await apiCall(`/similar/${productId}`);
        
        elements.modalTitle.textContent = `Similar to: ${data.product_name}`;
        elements.similarProductsGrid.innerHTML = '';
        
        if (data.similar_products.length === 0) {
            elements.similarProductsGrid.innerHTML = '<p>No similar products found.</p>';
        } else {
            data.similar_products.forEach(product => {
                const card = createProductCard(product, true);
                card.style.transform = 'none';
                card.style.marginBottom = '1rem';
                elements.similarProductsGrid.appendChild(card);
            });
        }
        
        elements.similarModal.style.display = 'block';
        showToast(`Found ${data.similar_products.length} similar products`);
    } catch (error) {
        showToast('Failed to load similar products', 'error');
    }
}

// Helper Functions
function getCurrentUserName() {
    if (!currentUser) return 'Unknown User';
    const user = allUsers.find(u => u.id === parseInt(currentUser));
    return user ? user.name : 'Unknown User';
}

function filterProducts() {
    const category = elements.categoryFilter.value;
    const searchTerm = elements.searchInput.value.toLowerCase();
    
    filteredProducts = allProducts.filter(product => {
        const matchesCategory = !category || product.category === category;
        const matchesSearch = !searchTerm || 
            product.name.toLowerCase().includes(searchTerm) ||
            product.description.toLowerCase().includes(searchTerm) ||
            product.brand.toLowerCase().includes(searchTerm);
        
        return matchesCategory && matchesSearch;
    });
    
    currentPage = 1;
    displayProducts();
    showToast(`Found ${filteredProducts.length} products`);
}

function clearFilters() {
    elements.categoryFilter.value = '';
    elements.searchInput.value = '';
    filteredProducts = [...allProducts];
    currentPage = 1;
    displayProducts();
    showToast('Filters cleared');
}

// Event Listeners
elements.userSelect.addEventListener('change', (e) => {
    currentUser = e.target.value;
    if (currentUser) {
        elements.getRecommendationsBtn.disabled = false;
    }
});

elements.getRecommendationsBtn.addEventListener('click', () => {
    if (currentUser) {
        getUserRecommendations(currentUser);
    } else {
        showToast('Please select a user first', 'warning');
    }
});

elements.collaborativeBtn.addEventListener('click', () => {
    if (currentUser) {
        getUserRecommendations(currentUser, 'collaborative');
        elements.collaborativeBtn.classList.add('btn-primary');
        elements.hybridBtn.classList.remove('btn-primary');
    } else {
        showToast('Please select a user first', 'warning');
    }
});

elements.hybridBtn.addEventListener('click', () => {
    if (currentUser) {
        getUserRecommendations(currentUser, 'hybrid');
        elements.hybridBtn.classList.add('btn-primary');
        elements.collaborativeBtn.classList.remove('btn-primary');
    } else {
        showToast('Please select a user first', 'warning');
    }
});

elements.categoryFilter.addEventListener('change', filterProducts);
elements.searchInput.addEventListener('input', filterProducts);
elements.clearFiltersBtn.addEventListener('click', clearFilters);

elements.prevPage.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        displayProducts();
    }
});

elements.nextPage.addEventListener('click', () => {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        displayProducts();
    }
});

// Modal Event Listeners
elements.closeModal.addEventListener('click', () => {
    elements.similarModal.style.display = 'none';
});

window.addEventListener('click', (e) => {
    if (e.target === elements.similarModal) {
        elements.similarModal.style.display = 'none';
    }
});

// Navigation
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Remove active class from all links
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        
        // Add active class to clicked link
        link.classList.add('active');
        
        // Smooth scroll to section
        const targetId = link.getAttribute('href').substring(1);
        const targetElement = document.getElementById(targetId);
        if (targetElement) {
            targetElement.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// Initialize Application
async function initApp() {
    try {
        showToast('Loading Fashion Recommendation System...');
        
        await Promise.all([
            loadUsers(),
            loadProducts()
        ]);
        
        showToast('Application loaded successfully!');
    } catch (error) {
        showToast('Failed to initialize application', 'error');
        console.error('Initialization error:', error);
    }
}

// Start the application when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// Global function to make it accessible from HTML onclick

window.showSimilarProducts = showSimilarProducts;
