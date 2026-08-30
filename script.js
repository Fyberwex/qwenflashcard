// App State
const state = {
    decks: [],
    profile: {
        username: 'Learner',
        avatar: '👤',
        level: 1,
        xp: 0,
        xpNeeded: 100,
        streak: 0,
        lastStudyDate: null,
        totalReviews: 0,
        masteredCards: 0
    },
    currentView: 'decks',
    currentDeck: null,
    sessionCards: [],
    currentCardIndex: 0,
    sessionStartTime: null,
    sessionStats: {
        reviewed: 0,
        correct: 0,
        incorrect: 0
    },
    theme: 'light'
};

// SRS Intervals (in days)
const SRS_INTERVALS = {
    again: 0,      // Review immediately
    good: 3,       // 3 days
    easy: 7        // 7 days
};

// XP rewards
const XP_REWARDS = {
    review: 5,
    good: 10,
    easy: 15,
    sessionComplete: 50
};

// DOM Elements
const elements = {
    views: document.querySelectorAll('.view'),
    navBtns: document.querySelectorAll('.nav-btn'),
    decksGrid: document.getElementById('decks-grid'),
    deckSelector: document.getElementById('deck-selector'),
    flashcard: document.getElementById('flashcard'),
    cardFront: document.getElementById('card-front'),
    cardBack: document.getElementById('card-back'),
    cardExample: document.getElementById('card-example'),
    cardNotes: document.getElementById('card-notes'),
    gradingButtons: document.getElementById('grading-buttons'),
    startSessionBtn: document.getElementById('start-session-btn'),
    sessionComplete: document.getElementById('session-complete'),
    cardCounter: document.getElementById('card-counter'),
    dueCount: document.getElementById('due-count'),
    modalOverlay: document.getElementById('modal-overlay'),
    deckModal: document.getElementById('deck-modal'),
    cardModal: document.getElementById('card-modal'),
    importExportModal: document.getElementById('import-export-modal'),
    themeModal: document.getElementById('theme-modal')
};

// Initialize App
function init() {
    loadData();
    setupEventListeners();
    renderDecks();
    updateProfileUI();
    updateStatsUI();
    updateDueCount();
    applyTheme(state.theme);
    createBackgroundParticles();
}

// LocalStorage Functions
function saveData() {
    localStorage.setItem('linguaFlash_decks', JSON.stringify(state.decks));
    localStorage.setItem('linguaFlash_profile', JSON.stringify(state.profile));
    localStorage.setItem('linguaFlash_theme', state.theme);
}

function loadData() {
    const decks = localStorage.getItem('linguaFlash_decks');
    const profile = localStorage.getItem('linguaFlash_profile');
    const theme = localStorage.getItem('linguaFlash_theme');
    
    if (decks) state.decks = JSON.parse(decks);
    if (profile) state.profile = JSON.parse(profile);
    if (theme) state.theme = theme;
    
    // Check and update streak
    checkStreak();
}

// Event Listeners
function setupEventListeners() {
    // Navigation
    elements.navBtns.forEach(btn => {
        btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    
    // Deck actions
    document.getElementById('add-deck-btn').addEventListener('click', showDeckModal);
    document.getElementById('save-deck').addEventListener('click', saveDeck);
    document.getElementById('cancel-deck').addEventListener('click', hideModals);
    
    // Card actions
    document.getElementById('save-card').addEventListener('click', saveCard);
    document.getElementById('cancel-card').addEventListener('click', hideModals);
    
    // Study session
    elements.startSessionBtn.addEventListener('click', startSession);
    elements.flashcard.addEventListener('click', flipCard);
    
    // Grading buttons
    document.querySelectorAll('#grading-buttons .btn').forEach(btn => {
        btn.addEventListener('click', (e) => handleGrade(e.target.dataset.grade));
    });
    
    // Session complete
    document.getElementById('new-session-btn').addEventListener('click', resetSession);
    
    // Profile
    document.getElementById('username-input').addEventListener('change', updateUsername);
    
    // Import/Export
    document.getElementById('theme-toggle').addEventListener('click', () => showModal('theme'));
    document.getElementById('import-export').addEventListener('click', () => showModal('importExport'));
    document.getElementById('export-data').addEventListener('click', exportData);
    document.getElementById('import-file').addEventListener('change', importData);
    document.getElementById('close-import-export').addEventListener('click', hideModals);
    document.getElementById('close-theme').addEventListener('click', hideModals);
    
    // Theme selection
    document.querySelectorAll('.theme-option').forEach(btn => {
        btn.addEventListener('click', () => {
            state.theme = btn.dataset.theme;
            applyTheme(state.theme);
            saveData();
            hideModals();
        });
    });
    
    // Modal overlay click
    elements.modalOverlay.addEventListener('click', hideModals);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboard);
}

// View Switching
function switchView(viewName) {
    state.currentView = viewName;
    
    elements.views.forEach(view => {
        view.classList.remove('active');
        if (view.id === `${viewName}-view`) {
            view.classList.add('active');
        }
    });
    
    elements.navBtns.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.view === viewName) {
            btn.classList.add('active');
        }
    });
    
    if (viewName === 'study') {
        populateDeckSelector();
        updateDueCount();
    } else if (viewName === 'stats') {
        updateStatsUI();
    } else if (viewName === 'profile') {
        updateProfileUI();
    }
}

// Deck Functions
function renderDecks() {
    elements.decksGrid.innerHTML = '';
    
    if (state.decks.length === 0) {
        elements.decksGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">No decks yet. Create your first deck!</p>';
        return;
    }
    
    state.decks.forEach(deck => {
        const card = document.createElement('div');
        card.className = 'deck-card glass';
        card.innerHTML = `
            <div class="deck-actions">
                <button onclick="editDeck('${deck.id}')">✏️</button>
                <button onclick="deleteDeck('${deck.id}')">🗑️</button>
                <button onclick="addCardToDeck('${deck.id}')">➕</button>
            </div>
            <h3>${escapeHtml(deck.name)}</h3>
            <p>${escapeHtml(deck.description || 'No description')}</p>
            <div class="deck-stats">
                <span>📚 ${deck.cards.length} cards</span>
                <span>📅 ${getDueCount(deck)} due</span>
            </div>
        `;
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.deck-actions')) {
                state.currentDeck = deck.id;
                switchView('study');
            }
        });
        elements.decksGrid.appendChild(card);
    });
}

function showDeckModal(editId = null) {
    const modal = elements.deckModal;
    const title = document.getElementById('deck-modal-title');
    const nameInput = document.getElementById('deck-name');
    const descInput = document.getElementById('deck-description');
    
    if (editId) {
        const deck = state.decks.find(d => d.id === editId);
        title.textContent = 'Edit Deck';
        nameInput.value = deck.name;
        descInput.value = deck.description || '';
        modal.dataset.editId = editId;
    } else {
        title.textContent = 'Create Deck';
        nameInput.value = '';
        descInput.value = '';
        delete modal.dataset.editId;
    }
    
    showModal('deck');
}

function saveDeck() {
    const modal = elements.deckModal;
    const name = document.getElementById('deck-name').value.trim();
    const description = document.getElementById('deck-description').value.trim();
    
    if (!name) {
        alert('Please enter a deck name');
        return;
    }
    
    const editId = modal.dataset.editId;
    
    if (editId) {
        const deck = state.decks.find(d => d.id === editId);
        deck.name = name;
        deck.description = description;
    } else {
        const newDeck = {
            id: generateId(),
            name,
            description,
            cards: [],
            createdAt: Date.now()
        };
        state.decks.push(newDeck);
    }
    
    saveData();
    renderDecks();
    hideModals();
}

function editDeck(id) {
    showDeckModal(id);
}

function deleteDeck(id) {
    if (confirm('Are you sure you want to delete this deck?')) {
        state.decks = state.decks.filter(d => d.id !== id);
        if (state.currentDeck === id) state.currentDeck = null;
        saveData();
        renderDecks();
    }
}

function addCardToDeck(deckId) {
    state.currentDeck = deckId;
    showCardModal();
}

// Expose functions to global scope for onclick handlers
window.editDeck = editDeck;
window.deleteDeck = deleteDeck;
window.addCardToDeck = addCardToDeck;

// Card Functions
function showCardModal(editCard = null) {
    const modal = elements.cardModal;
    const title = document.getElementById('card-modal-title');
    const frontInput = document.getElementById('card-front-input');
    const backInput = document.getElementById('card-back-input');
    const exampleInput = document.getElementById('card-example-input');
    const notesInput = document.getElementById('card-notes-input');
    
    if (editCard) {
        title.textContent = 'Edit Card';
        frontInput.value = editCard.front;
        backInput.value = editCard.back;
        exampleInput.value = editCard.example || '';
        notesInput.value = editCard.notes || '';
        modal.dataset.editCardId = editCard.id;
    } else {
        title.textContent = 'Add Card';
        frontInput.value = '';
        backInput.value = '';
        exampleInput.value = '';
        notesInput.value = '';
        delete modal.dataset.editCardId;
    }
    
    showModal('card');
}

function saveCard() {
    const modal = elements.cardModal;
    const front = document.getElementById('card-front-input').value.trim();
    const back = document.getElementById('card-back-input').value.trim();
    const example = document.getElementById('card-example-input').value.trim();
    const notes = document.getElementById('card-notes-input').value.trim();
    
    if (!front || !back) {
        alert('Please fill in both front and back of the card');
        return;
    }
    
    const deck = state.decks.find(d => d.id === state.currentDeck);
    if (!deck) {
        alert('Please select a deck first');
        return;
    }
    
    const editCardId = modal.dataset.editCardId;
    
    if (editCardId) {
        const card = deck.cards.find(c => c.id === editCardId);
        card.front = front;
        card.back = back;
        card.example = example;
        card.notes = notes;
    } else {
        const newCard = {
            id: generateId(),
            front,
            back,
            example,
            notes,
            interval: 0,
            easeFactor: 2.5,
            repetitions: 0,
            dueDate: Date.now(),
            lastReviewed: null,
            reviews: 0,
            correctReviews: 0
        };
        deck.cards.push(newCard);
    }
    
    saveData();
    renderDecks();
    hideModals();
}

// Study Session Functions
function populateDeckSelector() {
    elements.deckSelector.innerHTML = '';
    
    state.decks.forEach(deck => {
        const option = document.createElement('option');
        option.value = deck.id;
        option.textContent = `${deck.name} (${deck.cards.length} cards)`;
        if (deck.id === state.currentDeck) option.selected = true;
        elements.deckSelector.appendChild(option);
    });
    
    elements.deckSelector.addEventListener('change', (e) => {
        state.currentDeck = e.target.value;
    });
}

function getDueCount(deck) {
    const now = Date.now();
    return deck.cards.filter(card => card.dueDate <= now).length;
}

function updateDueCount() {
    let totalDue = 0;
    if (state.currentDeck) {
        const deck = state.decks.find(d => d.id === state.currentDeck);
        if (deck) totalDue = getDueCount(deck);
    } else {
        state.decks.forEach(deck => {
            totalDue += getDueCount(deck);
        });
    }
    elements.dueCount.textContent = totalDue;
}

function selectSessionCards() {
    const deck = state.decks.find(d => d.id === state.currentDeck);
    if (!deck || deck.cards.length === 0) return [];
    
    const now = Date.now();
    const cards = [...deck.cards];
    
    // Smart selection algorithm
    cards.sort((a, b) => {
        // Priority 1: Overdue cards
        const aOverdue = a.dueDate < now ? 1 : 0;
        const bOverdue = b.dueDate < now ? 1 : 0;
        if (aOverdue !== bOverdue) return bOverdue - aOverdue;
        
        // Priority 2: Poorly answered (low ease factor)
        if (a.easeFactor !== b.easeFactor) return a.easeFactor - b.easeFactor;
        
        // Priority 3: Never seen
        const aNeverSeen = a.repetitions === 0 ? 1 : 0;
        const bNeverSeen = b.repetitions === 0 ? 1 : 0;
        if (aNeverSeen !== bNeverSeen) return bNeverSeen - aNeverSeen;
        
        // Priority 4: Least reviewed
        if (a.reviews !== b.reviews) return a.reviews - b.reviews;
        
        // Priority 5: Due soon
        return a.dueDate - b.dueDate;
    });
    
    // Select up to 10 cards without repeats
    return cards.slice(0, 10);
}

function startSession() {
    if (!state.currentDeck) {
        alert('Please select a deck first');
        return;
    }
    
    const deck = state.decks.find(d => d.id === state.currentDeck);
    if (!deck || deck.cards.length === 0) {
        alert('This deck has no cards. Add some cards first!');
        return;
    }
    
    state.sessionCards = selectSessionCards();
    if (state.sessionCards.length === 0) {
        alert('No cards available for review');
        return;
    }
    
    state.currentCardIndex = 0;
    state.sessionStartTime = Date.now();
    state.sessionStats = { reviewed: 0, correct: 0, incorrect: 0 };
    
    elements.startSessionBtn.classList.add('hidden');
    elements.flashcard.classList.remove('hidden');
    elements.gradingButtons.classList.add('hidden');
    elements.sessionComplete.classList.add('hidden');
    
    showCurrentCard();
}

function showCurrentCard() {
    const card = state.sessionCards[state.currentCardIndex];
    if (!card) return;
    
    elements.flashcard.classList.remove('flipped');
    elements.cardFront.textContent = card.front;
    elements.cardBack.textContent = card.back;
    elements.cardExample.textContent = card.example || '';
    elements.cardNotes.textContent = card.notes || '';
    elements.cardCounter.textContent = `${state.currentCardIndex + 1}/${state.sessionCards.length}`;
    
    setTimeout(() => {
        elements.gradingButtons.classList.add('hidden');
    }, 300);
}

function flipCard() {
    elements.flashcard.classList.toggle('flipped');
    
    if (elements.flashcard.classList.contains('flipped')) {
        elements.gradingButtons.classList.remove('hidden');
    }
}

function handleGrade(grade) {
    const card = state.sessionCards[state.currentCardIndex];
    const deck = state.decks.find(d => d.id === state.currentDeck);
    const actualCard = deck.cards.find(c => c.id === card.id);
    
    // Update SRS data
    updateSRS(actualCard, grade);
    
    // Update session stats
    state.sessionStats.reviewed++;
    if (grade === 'again') {
        state.sessionStats.incorrect++;
    } else {
        state.sessionStats.correct++;
    }
    
    // Update profile stats
    state.profile.totalReviews++;
    state.profile.xp += XP_REWARDS.review;
    if (grade === 'good') state.profile.xp += XP_REWARDS.good;
    if (grade === 'easy') state.profile.xp += XP_REWARDS.easy;
    
    checkLevelUp();
    updateStreak();
    
    // Move to next card or complete session
    if (state.currentCardIndex < state.sessionCards.length - 1) {
        state.currentCardIndex++;
        showCurrentCard();
    } else {
        completeSession();
    }
    
    saveData();
    updateProfileUI();
}

function updateSRS(card, grade) {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    
    card.lastReviewed = now;
    card.reviews++;
    
    if (grade === 'again') {
        card.repetitions = 0;
        card.interval = 1;
        card.easeFactor = Math.max(1.3, card.easeFactor - 0.2);
        card.dueDate = now + dayMs;
    } else if (grade === 'good') {
        card.repetitions++;
        card.interval = card.repetitions === 1 ? 1 : 
                       card.repetitions === 2 ? 3 : 
                       Math.round(card.interval * card.easeFactor);
        card.easeFactor = Math.min(3.0, card.easeFactor + 0.1);
        card.dueDate = now + (card.interval * dayMs);
    } else if (grade === 'easy') {
        card.repetitions++;
        card.interval = card.repetitions === 1 ? 4 : 
                       Math.round(card.interval * card.easeFactor * 1.3);
        card.easeFactor = Math.min(3.0, card.easeFactor + 0.15);
        card.dueDate = now + (card.interval * dayMs);
    }
    
    // Check if mastered (interval >= 21 days)
    if (card.interval >= 21) {
        state.profile.masteredCards++;
    }
}

function completeSession() {
    const endTime = Date.now();
    const duration = Math.floor((endTime - state.sessionStartTime) / 1000);
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    
    const accuracy = state.sessionStats.reviewed > 0 
        ? Math.round((state.sessionStats.correct / state.sessionStats.reviewed) * 100) 
        : 0;
    
    state.profile.xp += XP_REWARDS.sessionComplete;
    
    document.getElementById('session-reviewed').textContent = state.sessionStats.reviewed;
    document.getElementById('session-accuracy').textContent = `${accuracy}%`;
    document.getElementById('session-time').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    document.getElementById('session-streak').textContent = state.profile.streak;
    
    elements.flashcard.classList.add('hidden');
    elements.gradingButtons.classList.add('hidden');
    elements.sessionComplete.classList.remove('hidden');
    
    startConfetti();
    saveData();
    updateProfileUI();
}

function resetSession() {
    elements.sessionComplete.classList.add('hidden');
    elements.startSessionBtn.classList.remove('hidden');
    elements.flashcard.classList.remove('hidden');
    stopConfetti();
    populateDeckSelector();
    updateDueCount();
}

// Profile Functions
function updateUsername() {
    const input = document.getElementById('username-input');
    state.profile.username = input.value.trim() || 'Learner';
    saveData();
}

function updateProfileUI() {
    document.getElementById('user-avatar').textContent = state.profile.avatar;
    document.getElementById('username-input').value = state.profile.username;
    document.getElementById('user-level').textContent = state.profile.level;
    document.getElementById('user-xp').textContent = state.profile.xp;
    document.getElementById('xp-needed').textContent = state.profile.xpNeeded;
    document.getElementById('mastered-count').textContent = state.profile.masteredCards;
    document.getElementById('streak-count').textContent = state.profile.streak;
    document.getElementById('total-reviews').textContent = state.profile.totalReviews;
    
    const xpPercent = (state.profile.xp / state.profile.xpNeeded) * 100;
    document.getElementById('xp-fill').style.width = `${xpPercent}%`;
}

function checkLevelUp() {
    while (state.profile.xp >= state.profile.xpNeeded) {
        state.profile.xp -= state.profile.xpNeeded;
        state.profile.level++;
        state.profile.xpNeeded = Math.round(state.profile.xpNeeded * 1.5);
        
        // Show level up notification
        showNotification(`🎉 Level Up! You're now level ${state.profile.level}!`);
    }
}

function updateStreak() {
    const today = new Date().toDateString();
    
    if (state.profile.lastStudyDate !== today) {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
        
        if (state.profile.lastStudyDate === yesterday) {
            state.profile.streak++;
        } else if (state.profile.lastStudyDate !== today) {
            state.profile.streak = 1;
        }
        
        state.profile.lastStudyDate = today;
    }
}

function checkStreak() {
    const today = new Date().toDateString();
    const lastStudy = state.profile.lastStudyDate;
    
    if (lastStudy && lastStudy !== today) {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
        if (lastStudy !== yesterday) {
            state.profile.streak = 0;
        }
    }
}

// Stats Functions
function updateStatsUI() {
    const today = new Date().toDateString();
    let todayReviewed = 0;
    let totalCorrect = 0;
    let totalReviews = 0;
    let totalCards = 0;
    let totalDue = 0;
    
    state.decks.forEach(deck => {
        totalCards += deck.cards.length;
        totalDue += getDueCount(deck);
        
        deck.cards.forEach(card => {
            if (card.lastReviewed) {
                const reviewDate = new Date(card.lastReviewed).toDateString();
                if (reviewDate === today) {
                    todayReviewed++;
                }
                totalReviews += card.reviews;
                totalCorrect += card.correctReviews;
            }
        });
    });
    
    const accuracy = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 0;
    
    document.getElementById('today-reviewed').textContent = todayReviewed;
    document.getElementById('due-soon').textContent = totalDue;
    document.getElementById('total-cards').textContent = totalCards;
    document.getElementById('overall-accuracy').textContent = `${accuracy}%`;
}

// Theme Functions
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    state.theme = theme;
}

// Import/Export Functions
function exportData() {
    const data = {
        decks: state.decks,
        profile: state.profile,
        exportDate: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linguaflash-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    showNotification('Data exported successfully!');
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            
            if (data.decks) {
                state.decks = data.decks;
            }
            if (data.profile) {
                state.profile = { ...state.profile, ...data.profile };
            }
            
            saveData();
            renderDecks();
            updateProfileUI();
            updateStatsUI();
            
            showNotification('Data imported successfully!');
        } catch (error) {
            alert('Error importing data: Invalid file format');
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

// Modal Functions
function showModal(type) {
    elements.modalOverlay.classList.remove('hidden');
    
    switch(type) {
        case 'deck':
            elements.deckModal.classList.remove('hidden');
            break;
        case 'card':
            elements.cardModal.classList.remove('hidden');
            break;
        case 'importExport':
            elements.importExportModal.classList.remove('hidden');
            break;
        case 'theme':
            elements.themeModal.classList.remove('hidden');
            break;
    }
}

function hideModals() {
    elements.modalOverlay.classList.add('hidden');
    elements.deckModal.classList.add('hidden');
    elements.cardModal.classList.add('hidden');
    elements.importExportModal.classList.add('hidden');
    elements.themeModal.classList.add('hidden');
    
    // Clear any edit data
    delete elements.deckModal.dataset.editId;
    delete elements.cardModal.dataset.editCardId;
}

// Notification System
function showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'glass';
    notification.style.cssText = `
        position: fixed;
        bottom: 2rem;
        right: 2rem;
        padding: 1rem 2rem;
        border-radius: 12px;
        z-index: 2000;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Keyboard Shortcuts
function handleKeyboard(e) {
    if (elements.modalOverlay.classList.contains('hidden')) {
        if (e.code === 'Space' && !elements.flashcard.classList.contains('hidden')) {
            e.preventDefault();
            flipCard();
        } else if (e.code === 'Digit1' && elements.gradingButtons.classList.contains('hidden') === false) {
            handleGrade('again');
        } else if (e.code === 'Digit2' && elements.gradingButtons.classList.contains('hidden') === false) {
            handleGrade('good');
        } else if (e.code === 'Digit3' && elements.gradingButtons.classList.contains('hidden') === false) {
            handleGrade('easy');
        }
    }
}

// Utility Functions
function generateId() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Background Particles
function createBackgroundParticles() {
    const container = document.getElementById('background-animation');
    const particleCount = 20;
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = `${Math.random() * 100}%`;
        particle.style.top = `${Math.random() * 100}%`;
        particle.style.width = `${Math.random() * 20 + 5}px`;
        particle.style.height = particle.style.width;
        particle.style.animationDelay = `${Math.random() * 20}s`;
        particle.style.animationDuration = `${Math.random() * 20 + 15}s`;
        container.appendChild(particle);
    }
}

// Confetti Animation
let confettiAnimation = null;

function startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.parentElement.offsetWidth;
    canvas.height = canvas.parentElement.offsetHeight;
    
    const particles = [];
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffa500', '#ff69b4'];
    
    for (let i = 0; i < 200; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            vx: Math.random() * 4 - 2,
            vy: Math.random() * 4 + 2,
            size: Math.random() * 8 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * 360,
            rotationSpeed: Math.random() * 10 - 5
        });
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.rotationSpeed;
            
            if (p.y > canvas.height) {
                p.y = -20;
                p.x = Math.random() * canvas.width;
            }
            
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
        });
        
        confettiAnimation = requestAnimationFrame(animate);
    }
    
    animate();
}

function stopConfetti() {
    if (confettiAnimation) {
        cancelAnimationFrame(confettiAnimation);
        confettiAnimation = null;
    }
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
