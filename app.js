// State Management
const state = {
    currentStepIndex: 0,
    answers: {
        currentFYDays: null,
        isIndianOrPIO: null,
        isLeavingForEmploymentOrCrew: null,
        indianIncomeExceeds15L: null,
        preceding4FYDays: null,
        preceding7FYDays: null,
        residentIn2Of10FYs: null
    },
    activeSteps: [] // to keep track of which questions were actually asked
};

// Logic Helpers
function isSpecialRNOR(s) {
    return s.isIndianOrPIO && 
           !s.isLeavingForEmploymentOrCrew && 
           s.indianIncomeExceeds15L && 
           s.currentFYDays >= 120 && 
           s.currentFYDays < 182 && 
           s.preceding4FYDays >= 365;
}

function isResident(s) {
    if (s.currentFYDays >= 182) return true;
    if (s.currentFYDays < 60) return false;
    
    if (s.isLeavingForEmploymentOrCrew) return false; 
    if (s.isIndianOrPIO && !s.indianIncomeExceeds15L) return false; 
    
    if (s.isIndianOrPIO && s.indianIncomeExceeds15L) {
        return s.currentFYDays >= 120 && s.preceding4FYDays >= 365;
    } else {
        return s.currentFYDays >= 60 && s.preceding4FYDays >= 365;
    }
}

function determineStatus(s) {
    if (!isResident(s)) {
        return {
            status: "Non-Resident (NR)",
            code: "NR",
            color: "text-slate-600",
            bg: "bg-slate-100",
            reason: "You did not meet the basic conditions to be a resident. (Stayed < 182 days and did not meet the secondary 60/120 + 365 days rule).",
            tax: "Only income earned or received in India is taxable in India. Global income is not taxable."
        };
    }

    if (isSpecialRNOR(s)) {
        return {
            status: "Resident but Not Ordinarily Resident (RNOR)",
            code: "RNOR",
            color: "text-gold-600",
            bg: "bg-gold-50",
            reason: "You met the special provision: Indian citizen/PIO on visit, Indian income > ₹15L, stayed between 120-181 days, and >=365 days in past 4 years.",
            tax: "Income earned in India is taxable. Foreign income is generally NOT taxable unless derived from a business controlled in India."
        };
    }

    // Normal resident, check additional conditions
    if (s.preceding7FYDays >= 730 && s.residentIn2Of10FYs) {
        return {
            status: "Resident and Ordinarily Resident (ROR)",
            code: "ROR",
            color: "text-navy-700",
            bg: "bg-navy-50",
            reason: "You met the basic conditions AND both additional conditions (Resident in 2/10 past years AND >= 730 days in past 7 years).",
            tax: "Global income is taxable in India (subject to Double Taxation Avoidance Agreements)."
        };
    } else {
        return {
            status: "Resident but Not Ordinarily Resident (RNOR)",
            code: "RNOR",
            color: "text-gold-600",
            bg: "bg-gold-50",
            reason: "You met the basic conditions but FAILED one or both additional conditions (either < 730 days in past 7 years, or not resident in 2/10 past years).",
            tax: "Income earned in India is taxable. Foreign income is generally NOT taxable unless derived from a business controlled in India."
        };
    }
}

// Questionnaire Definition
const allQuestions = [
    {
        id: 'q1',
        title: "Current Financial Year",
        text: "How many days did you stay in India during the current Financial Year?",
        type: 'number',
        key: 'currentFYDays',
        condition: () => true
    },
    {
        id: 'q2',
        title: "Citizenship & Origin",
        text: "Are you an Indian Citizen or a Person of Indian Origin (PIO)?",
        type: 'boolean',
        key: 'isIndianOrPIO',
        condition: (s) => s.currentFYDays >= 60 && s.currentFYDays < 182
    },
    {
        id: 'q3',
        title: "Purpose of Leaving",
        text: "Are you leaving India for employment outside India OR as a crew member of an Indian ship?",
        subtext: "If yes, the 60-day rule is substituted with 182 days.",
        type: 'boolean',
        key: 'isLeavingForEmploymentOrCrew',
        condition: (s) => s.currentFYDays >= 60 && s.currentFYDays < 182 && s.isIndianOrPIO === true
    },
    {
        id: 'q4',
        title: "Indian Income Level",
        text: "Does your total Indian income (excluding foreign sources) exceed ₹15 Lakhs?",
        type: 'boolean',
        key: 'indianIncomeExceeds15L',
        condition: (s) => s.currentFYDays >= 60 && s.currentFYDays < 182 && s.isIndianOrPIO === true && s.isLeavingForEmploymentOrCrew === false
    },
    {
        id: 'q5',
        title: "Preceding 4 Years",
        text: "How many days did you stay in India during the preceding 4 Financial Years combined?",
        type: 'number',
        key: 'preceding4FYDays',
        condition: (s) => {
            if(s.currentFYDays >= 182) return false;
            if(s.currentFYDays < 60) return false;
            if(s.isLeavingForEmploymentOrCrew === true) return false; 
            if(s.isIndianOrPIO === true && s.indianIncomeExceeds15L === false) return false; 
            return true; 
        }
    },
    {
        id: 'q6',
        title: "Preceding 7 Years",
        text: "How many days did you stay in India during the preceding 7 Financial Years combined?",
        type: 'number',
        key: 'preceding7FYDays',
        condition: (s) => {
            // Only ask if Resident AND not already a special RNOR
            if (!isResident(s)) return false;
            if (isSpecialRNOR(s)) return false;
            return true;
        }
    },
    {
        id: 'q7',
        title: "Past Residency",
        text: "Were you a Resident of India in at least 2 out of the 10 preceding Financial Years?",
        type: 'boolean',
        key: 'residentIn2Of10FYs',
        condition: (s) => {
            if (!isResident(s)) return false;
            if (isSpecialRNOR(s)) return false;
            return true;
        }
    }
];

// DOM Elements
const screenStart = document.getElementById('screen-start');
const screenQuestion = document.getElementById('screen-question');
const screenResult = document.getElementById('screen-result');
const progressContainer = document.getElementById('progress-container');
const progressBar = document.getElementById('progress-bar');
const btnStart = document.getElementById('btn-start');
const btnNext = document.getElementById('btn-next');
const btnPrev = document.getElementById('btn-prev');
const btnRestart = document.getElementById('btn-restart');
const questionIndicator = document.getElementById('question-indicator');
const questionText = document.getElementById('question-text');
const questionSubtext = document.getElementById('question-subtext');
const inputContainer = document.getElementById('input-container');
const liveDaysCounter = document.getElementById('live-days-counter');

// Core Functions
function startQuestionnaire() {
    state.currentStepIndex = 0;
    state.answers = {
        currentFYDays: null,
        isIndianOrPIO: null,
        isLeavingForEmploymentOrCrew: null,
        indianIncomeExceeds15L: null,
        preceding4FYDays: null,
        preceding7FYDays: null,
        residentIn2Of10FYs: null
    };
    state.activeSteps = [];
    
    screenStart.classList.add('hidden');
    screenResult.classList.add('hidden');
    screenResult.innerHTML = '';
    btnRestart.classList.add('hidden');
    
    screenQuestion.classList.remove('hidden');
    progressContainer.style.display = 'block';
    
    buildActiveSteps();
    renderStep();
}

function buildActiveSteps() {
    // Determine the path based on current answers
    state.activeSteps = [];
    for (let i = 0; i < allQuestions.length; i++) {
        if (allQuestions[i].condition(state.answers)) {
            state.activeSteps.push(allQuestions[i]);
        }
    }
}

function updateProgressBar() {
    // rough estimation
    const progress = ((state.currentStepIndex) / state.activeSteps.length) * 100;
    progressBar.style.width = `${progress}%`;
}

function updateLiveCounter() {
    let total = (state.answers.currentFYDays || 0) + (state.answers.preceding4FYDays || 0) + (state.answers.preceding7FYDays || 0);
    liveDaysCounter.innerText = `${total} Days Tracked`;
}

function renderStep() {
    if (state.currentStepIndex >= state.activeSteps.length) {
        showResult();
        return;
    }

    const currentQ = state.activeSteps[state.currentStepIndex];
    
    questionIndicator.innerText = `Step ${state.currentStepIndex + 1} of ${state.activeSteps.length}`;
    questionText.innerText = currentQ.text;
    
    if (currentQ.subtext) {
        questionSubtext.innerText = currentQ.subtext;
        questionSubtext.classList.remove('hidden');
    } else {
        questionSubtext.classList.add('hidden');
    }

    inputContainer.innerHTML = ''; // clear

    if (currentQ.type === 'number') {
        const input = document.createElement('input');
        input.type = 'number';
        input.min = "0";
        input.className = "w-full md:w-1/2 p-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-gold-500 focus:border-gold-500 text-lg transition-all shadow-sm outline-none";
        input.placeholder = "Enter number of days";
        input.value = state.answers[currentQ.key] !== null ? state.answers[currentQ.key] : '';
        
        input.addEventListener('input', (e) => {
            state.answers[currentQ.key] = parseInt(e.target.value) || 0;
            updateLiveCounter();
        });
        
        inputContainer.appendChild(input);
        setTimeout(() => input.focus(), 50);

    } else if (currentQ.type === 'boolean') {
        const yesBtn = document.createElement('button');
        const noBtn = document.createElement('button');
        
        const btnClass = "flex-1 py-4 px-6 border-2 rounded-xl text-lg font-medium transition-all duration-200 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gold-500";
        const unselectedClass = "border-slate-200 text-slate-600 hover:border-navy-300 hover:bg-slate-50";
        const selectedClass = "border-navy-600 bg-navy-50 text-navy-800 shadow-sm";

        yesBtn.innerText = "Yes";
        noBtn.innerText = "No";

        const updateBtnStyles = () => {
            yesBtn.className = `${btnClass} ${state.answers[currentQ.key] === true ? selectedClass : unselectedClass}`;
            noBtn.className = `${btnClass} ${state.answers[currentQ.key] === false ? selectedClass : unselectedClass}`;
        };

        yesBtn.addEventListener('click', () => {
            state.answers[currentQ.key] = true;
            updateBtnStyles();
            setTimeout(nextStep, 200); // Auto advance slightly delayed
        });

        noBtn.addEventListener('click', () => {
            state.answers[currentQ.key] = false;
            updateBtnStyles();
            setTimeout(nextStep, 200);
        });

        updateBtnStyles();
        
        const flexDiv = document.createElement('div');
        flexDiv.className = "flex gap-4 w-full md:w-1/2";
        flexDiv.appendChild(yesBtn);
        flexDiv.appendChild(noBtn);
        inputContainer.appendChild(flexDiv);
    }

    btnPrev.classList.toggle('hidden', state.currentStepIndex === 0);
    
    // Add fade-in animation
    screenQuestion.classList.remove('animate-fade-in');
    void screenQuestion.offsetWidth; // trigger reflow
    screenQuestion.classList.add('animate-fade-in');

    updateProgressBar();
    updateLiveCounter();
}

function nextStep() {
    const currentQ = state.activeSteps[state.currentStepIndex];
    if (state.answers[currentQ.key] === null) {
        // Validation: must answer
        inputContainer.children[0].classList.add('ring-2', 'ring-red-400');
        setTimeout(() => inputContainer.children[0].classList.remove('ring-2', 'ring-red-400'), 500);
        return;
    }

    // Recalculate active steps in case answers changed the path
    buildActiveSteps();
    
    state.currentStepIndex++;
    renderStep();
}

function prevStep() {
    if (state.currentStepIndex > 0) {
        state.currentStepIndex--;
        renderStep();
    }
}

function showResult() {
    screenQuestion.classList.add('hidden');
    progressContainer.style.display = 'none';
    btnRestart.classList.remove('hidden');
    
    const result = determineStatus(state.answers);
    
    screenResult.innerHTML = `
        <div class="p-8 animate-fade-in">
            <div class="text-center mb-10">
                <div class="w-24 h-24 ${result.bg} rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner border border-slate-100">
                    <i data-lucide="award" class="w-12 h-12 ${result.color}"></i>
                </div>
                <h2 class="text-slate-500 font-semibold tracking-widest uppercase text-sm mb-2">Final Determination</h2>
                <h3 class="text-3xl md:text-4xl font-serif font-bold ${result.color}">${result.status}</h3>
            </div>
            
            <div class="bg-slate-50 rounded-xl p-6 mb-8 border border-slate-100">
                <h4 class="font-bold text-navy-800 mb-3 flex items-center gap-2">
                    <i data-lucide="scale" class="w-5 h-5 text-gold-600"></i> Legal Basis
                </h4>
                <p class="text-slate-700 leading-relaxed">${result.reason}</p>
            </div>

            <div class="bg-slate-50 rounded-xl p-6 mb-8 border border-slate-100">
                <h4 class="font-bold text-navy-800 mb-3 flex items-center gap-2">
                    <i data-lucide="landmark" class="w-5 h-5 text-gold-600"></i> Tax Implications
                </h4>
                <p class="text-slate-700 leading-relaxed">${result.tax}</p>
            </div>

            <div class="border-t border-slate-100 pt-8 mt-4 flex flex-col md:flex-row justify-between items-center gap-4 print-hide">
                <p class="text-xs text-slate-500 max-w-sm">This summary is generated based on your inputs and Section 6 of the Income Tax Act, 1961.</p>
                <button onclick="window.print()" class="bg-navy-800 hover:bg-navy-900 text-white font-semibold py-2 px-6 rounded-lg shadow transition-colors flex items-center gap-2">
                    <i data-lucide="printer" class="w-4 h-4"></i> Print Summary
                </button>
            </div>
        </div>
    `;
    
    screenResult.classList.remove('hidden');
    lucide.createIcons(); // re-init icons in innerHTML
}

// Event Listeners
btnStart.addEventListener('click', startQuestionnaire);
btnNext.addEventListener('click', nextStep);
btnPrev.addEventListener('click', prevStep);
btnRestart.addEventListener('click', startQuestionnaire);

// Handle Enter key for inputs
document.addEventListener('keypress', function (e) {
    if (e.key === 'Enter' && !screenQuestion.classList.contains('hidden')) {
        nextStep();
    }
});
