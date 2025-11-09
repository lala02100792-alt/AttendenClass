document.addEventListener('DOMContentLoaded', () => {

    // --- 1. CONFIGURATION ---
    // ដាក់ Sheet ID របស់អ្នកនៅទីនេះ
    const SHEET_ID = '1ff9P9YjWpiBSKB6EbttKsXL_pxn-MRcIMI5D43gx8HM';
    const SHEET_NAME = 'DB';
    
    // URL ដើម្បីទាញទិន្នន័យជា CSV ពី Google Sheet ដែលបាន "Publish to web"
    const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${SHEET_NAME}`;

    // --- 2. GLOBAL STATE ---
    // នេះនឹងផ្ទុកទិន្នន័យសិស្សទាំងអស់
    let students = []; // { id: 0, name: "Student Name", status: "pending", reason: "" }
    let currentModalStudentIndex = -1; // តាមដានសិស្សដែលកំពុងបើក Modal

    // --- 3. DOM ELEMENT REFERENCES ---
    // ស្វែងរក Element ទាំងអស់ដែលយើងត្រូវការ
    const loader = document.getElementById('loader');
    const mainContent = document.getElementById('main-content');
    const subjectSelect = document.getElementById('subject-select');
    const timeIn = document.getElementById('time-in');
    const timeOut = document.getElementById('time-out');
    const datePicker = document.getElementById('date-picker');
    const studentListContainer = document.getElementById('student-list-container');
    const totalCountEl = document.getElementById('total-count');
    const presentCountEl = document.getElementById('present-count');
    const absentCountEl = document.getElementById('absent-count');
    const reportOutput = document.getElementById('report-output');
    const copyButton = document.getElementById('copy-button');
    const copySuccessToast = document.getElementById('copy-success');
    
    // Modal Elements
    const modal = document.getElementById('reason-modal');
    const modalCloseBtn = document.querySelector('.modal-close');
    const modalStudentName = document.getElementById('modal-student-name');
    const reasonInput = document.getElementById('reason-input');
    const saveReasonBtn = document.getElementById('save-reason-btn');

    // --- 4. CORE FUNCTIONS ---

    /**
     * កំណត់ថ្ងៃខែ និងម៉ោងបច្ចុប្បន្ន
     */
    function initializeDateTime() {
        const now = new Date();
        
        // កំណត់ថ្ងៃខែ (ទម្រង់ YYYY-MM-DD)
        const localDate = now.toLocaleDateString('en-CA'); // en-CA ផ្តល់ទម្រង់ YYYY-MM-DD
        datePicker.value = localDate;

        // កំណត់ម៉ោង (ទម្រង់ HH:MM)
        const localTime = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        timeIn.value = localTime;
        timeOut.value = localTime;
    }

    /**
     * ទាញទិន្នន័យពី Google Sheet CSV
     */
    async function fetchDataFromSheet() {
        try {
            const response = await fetch(CSV_URL);
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const csvText = await response.text();
            parseCSV(csvText);
            
            // បន្ទាប់ពីទិន្នន័យត្រូវបានទាញ និងញែក
            renderStudentList();
            updateSummary();
            generateReport();

            // បង្ហាញ UI
            loader.style.display = 'none';
            mainContent.style.display = 'block';

        } catch (error) {
            console.error('Error fetching data:', error);
            loader.innerHTML = '<p style="color: red;">Error: Could not load data. <br>Please ensure the sheet is "Published to web" as CSV.</p>';
        }
    }

    /**
     * ញែកអត្ថបទ CSV ទៅជាទិន្នន័យ Subjects និង Students
     */
    function parseCSV(csvText) {
        const rows = csvText.split('\n');
        const subjects = [];
        const studentNames = [];

        // ចាប់ផ្តើមពី index 1 ដើម្បីរំលង Header
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i].trim();
            if (!row) continue;

            // ញែក Cell (ដោះស្រាយជាមួយ "..." ដែល CSV បង្កើត)
            const columns = row.split('","').map(cell => cell.replace(/^"|"$/g, '').trim());

            // ទាញឈ្មោះសិស្សពី Column B (index 1) ក្នុង 33 ជួរដំបូង
            if (i <= 33 && columns[1]) {
                studentNames.push(columns[1]);
            }

            // ទាញមុខវិជ្ជាពី Column F (index 5) ក្នុង 6 ជួរដំបូង
            if (i <= 6 && columns[5]) {
                subjects.push(columns[5]);
            }
        }
        
        // បញ្ចូលមុខវិជ្ជាទៅក្នុង Dropdown
        subjectSelect.innerHTML = '<option value="">សូមជ្រើសរើស...</option>'; // Reset
        subjects.forEach(subject => {
            if (subject) { // ធានាថាមិនទទេ
                const option = document.createElement('option');
                option.value = subject;
                option.textContent = subject;
                subjectSelect.appendChild(option);
            }
        });

        // បង្កើត State សម្រាប់សិស្ស
        students = studentNames.map((name, index) => ({
            id: index,
            name: name,
            status: 'pending', // 'pending', 'present', 'absent'
            reason: ''
        }));
    }

    /**
     * បង្ហាញបញ្ជីសិស្សនៅលើទំព័រ
     */
    function renderStudentList() {
        studentListContainer.innerHTML = ''; // Clear existing list
        if (students.length === 0) {
            studentListContainer.innerHTML = '<p>មិនមានទិន្នន័យសិស្សទេ។</p>';
            return;
        }

        students.forEach((student, index) => {
            const studentEl = document.createElement('div');
            studentEl.className = 'student-item';
            studentEl.id = `student-${index}`; // ID សម្រាប់ងាយស្រួលរក
            
            studentEl.innerHTML = `
                <span class="student-name">${student.name}</span>
                <div class="button-group">
                    <button class="btn btn-present" data-index="${index}" data-status="present">
                        <i class="fa-solid fa-check"></i> វត្តមាន
                    </button>
                    <button class="btn btn-absent" data-index="${index}" data-status="absent">
                        <i class="fa-solid fa-times"></i> អវត្តមាន
                    </button>
                </div>
            `;
            studentListContainer.appendChild(studentEl);
        });
    }

    /**
     * គ្រប់គ្រងការចុចលើប៊ូតុងវត្តមាន
     */
    function handleAttendanceClick(e) {
        const target = e.target.closest('button');
        if (!target) return; // មិនមែនចុចប៊ូតុងទេ។

        const index = parseInt(target.dataset.index);
        const status = target.dataset.status;
        const student = students[index];

        // ស្ទាបស្ទង់ (Toggle)
        if (student.status === status) {
            // ចុចប៊ូតុងដដែល -> ដោះចេញ (Pending)
            student.status = 'pending';
            student.reason = '';
        } else {
            // ចុចប៊ូតុងថ្មី
            student.status = status;
            if (status === 'absent') {
                // បើអវត្តមាន បង្ហាញ Modal
                showReasonModal(index);
            } else {
                student.reason = ''; // ជម្រះមូលហេតុបើចុច 'វត្តមាន'
            }
        }
        
        updateStudentUI(index);
        updateSummary();
        generateReport();
    }

    /**
     * បង្ហាញ Modal សម្រាប់បញ្ចូលមូលហេតុ
     */
    function showReasonModal(index) {
        currentModalStudentIndex = index;
        const student = students[index];
        modalStudentName.textContent = student.name;
        reasonInput.value = student.reason; // បង្ហាញមូលហេតុដែលមានស្រាប់
        modal.style.display = 'block';
        reasonInput.focus();
    }

    /**
     * */
    function hideReasonModal() {
        modal.style.display = 'none';
        currentModalStudentIndex = -1;
    }

    /**
     * រក្សាទុកមូលហេតុពី Modal
     */
    function saveReason() {
        if (currentModalStudentIndex !== -1) {
            const student = students[currentModalStudentIndex];
            student.reason = reasonInput.value.trim();
            hideReasonModal();
            generateReport(); // បង្កើត Report ឡើងវិញជាមួយមូលហេតុថ្មី
        }
    }

    /**
     * Update UI សម្រាប់សិស្សម្នាក់
     */
    function updateStudentUI(index) {
        const student = students[index];
        const studentEl = document.getElementById(`student-${index}`);
        
        studentEl.classList.remove('present', 'absent');
        if (student.status === 'present') {
            studentEl.classList.add('present');
        } else if (student.status === 'absent') {
            studentEl.classList.add('absent');
        }
    }

    /**
     * Update តួលេខសរុប (វត្តមាន, អវត្តមាន)
     */
    function updateSummary() {
        const presentCount = students.filter(s => s.status === 'present').length;
        const absentCount = students.filter(s => s.status === 'absent').length;
        
        totalCountEl.textContent = students.length;
        presentCountEl.textContent = presentCount;
        absentCountEl.textContent = absentCount;
    }

    /**
     * បង្កើតអត្ថបទរបាយការណ៍
     */
    function generateReport() {
        const subject = subjectSelect.value || '(មិនបានជ្រើសរើស)';
        // ត្រូវ Format ថ្ងៃខែ ទៅជា DD/MM/YYYY
        let date = '(មិនបានជ្រើសរើស)';
        if (datePicker.value) {
            const [y, m, d] = datePicker.value.split('-');
            date = `${d}/${m}/${y}`;
        }
        
        const timeInVal = timeIn.value || 'N/A';
        const timeOutVal = timeOut.value || 'N/A';
        
        const totalStudents = students.length;
        const presentCount = students.filter(s => s.status === 'present').length;
        const absentCount = students.filter(s => s.status === 'absent').length;
        
        const absentList = students
            .filter(s => s.status === 'absent')
            .map(s => `${s.name} ${s.reason ? `(${s.reason})` : '(មិនមានមូលហេតុ)'}`)
            .join('\n');

        const reportText = `
====== របាយការណ៍វត្តមាន ======
មុខវិជ្ជា: ${subject}
កាលបរិច្ឆេទ: ${date}
ម៉ោងចូល: ${timeInVal}
ម៉ោងចេញ: ${timeOutVal}
---------------------------------
សរុបវត្តមាន: ${presentCount} / ${totalStudents}
សរុបអវត្តមាន: ${absentCount} / ${totalStudents}
---------------------------------
=== បញ្ជីអវត្តមាន ===
${absentList || '  (មិនមានអវត្តមាន)'}
`;
        // ប្រើ .trim() ដើម្បីលុបចន្លោះទំនេរនៅដើម និងចុង
        reportOutput.value = reportText.trim();
    }

    /**
     * ចម្លងរបាយការណ៍ទៅ Clipboard
     */
    function copyReport() {
        // ប្រើ Navigator Clipboard API ទំនើប
        navigator.clipboard.writeText(reportOutput.value).then(() => {
            // បង្ហាញសារ "បានចម្លង!"
            copySuccessToast.classList.add('show');
            setTimeout(() => {
                copySuccessToast.classList.remove('show');
            }, 2000); // លាក់វិញក្រោយ 2 វិនាទី
        }).catch(err => {
            console.error('Failed to copy: ', err);
            // វិធីចាស់ (Fallback) បើ Navigator API មិនដំណើរការ
            reportOutput.select();
            document.execCommand('copy');
        });
    }

    // --- 5. EVENT LISTENERS ---

    // គ្រប់គ្រងការចុចទាំងអស់នៅក្នុង Student List (Event Delegation)
    studentListContainer.addEventListener('click', handleAttendanceClick);

    // គ្រប់គ្រង Modal
    modalCloseBtn.addEventListener('click', hideReasonModal);
    saveReasonBtn.addEventListener('click', saveReason);
    // បិទ Modal ពេលចុចក្រៅ
    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            hideReasonModal();
        }
    });

    // គ្រប់គ្រងប៊ូតុង Copy
    copyButton.addEventListener('click', copyReport);

    // Update Report ដោយស្វ័យប្រវត្តិ ពេលមានការផ្លាស់ប្តូរ Input
    [subjectSelect, timeIn, timeOut, datePicker].forEach(el => {
        el.addEventListener('change', generateReport);
    });

    // --- 6. INITIALIZATION ---
    initializeDateTime(); // កំណត់ថ្ងៃខែ និងម៉ោង
    fetchDataFromSheet(); // ចាប់ផ្តើមទាញទិន្នន័យ
});