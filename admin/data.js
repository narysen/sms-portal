
let currentTab = 'students';
let editIndex = null;

// Safe helper to get DB with fallback defaults
function safeGetDB() {
  if (typeof window.getDB === 'function') return window.getDB();
  return { teachers: [], students: [], classes: [], courses: [], grades: [] };
}

// Safe helper to save DB
function safeSaveDB(data) {
  if (typeof window.saveDB === 'function') window.saveDB(data);
}

function populateClassFilter() {
  const db = safeGetDB();
  const classFilter = document.getElementById('classFilter');
  if (!classFilter) return;

  if (!db.classes || db.classes.length === 0) {
    classFilter.innerHTML = '<option value="ALL">All Class Sections</option>';
    return;
  }
  classFilter.innerHTML = '<option value="ALL">All Class Sections</option>' + 
    db.classes.map(c => `<option value="${c.sectionCode}">${c.sectionCode}</option>`).join('');
}

function switchAdminTab(tab, evt) {
  currentTab = tab;
  document.querySelectorAll('.sidebar .nav-btn').forEach(btn => btn.classList.remove('active'));
  
  // Check if the user clicked the "Courses" sidebar button
  if (tab === 'courses') {
    window.location.href = 'CourseManagement.html';
    return;
  }

  if (evt && evt.currentTarget) {
    evt.currentTarget.classList.add('active');
  }

  const titleMap = {
    teachers: "Teacher Management",
    students: "Student Database",
    classes: "Class Sections",
    courses: "Course Catalog",
    grades: "Teacher Score Entries",
    gpa: "GPA Engine Results"
  };

  const descMap = {
    teachers: "Manage academic instructors, contact information, and assigned core disciplines.",
    students: "Register new students, update addresses, contact details, parent info, and assign active classes.",
    classes: "Configure class sections, schedule classrooms, shifts, and assigned class advisors.",
    courses: "Maintain academic curriculum, credit hours, prerequisites, and assigned lecturers.",
    grades: "View and manage raw score evaluations across all classes and subjects.",
    gpa: "Real-time calculated grade point averages and academic status summaries across all students."
  };

  const btnTextMap = {
    teachers: "+ Add New Teacher",
    students: "+ Add New Student",
    classes: "+ Add Class Section",
    courses: "+ Add Course"
  };

  document.getElementById('tab-title').textContent = titleMap[tab] || '';
  document.getElementById('tab-desc').textContent = descMap[tab] || '';
  
  const addBtn = document.getElementById('add-btn');
  if (addBtn) {
    if (tab === 'grades' || tab === 'gpa') {
      addBtn.style.display = 'none';
    } else {
      addBtn.style.display = 'block';
      addBtn.textContent = btnTextMap[tab] || '+ Add Record';
    }
  }

  const filterContainer = document.getElementById('classFilterContainer');
  if (filterContainer) {
    filterContainer.style.display = (tab === 'students' || tab === 'grades' || tab === 'gpa') ? 'flex' : 'none';
  }

  renderAdminTable();
}

function renderAdminTable() {
  const db = safeGetDB();
  const head = document.getElementById('table-head');
  const body = document.getElementById('table-body');
  const search = (document.getElementById('adminSearch')?.value || '').toLowerCase();
  const selectedClass = document.getElementById('classFilter')?.value || 'ALL';
  
  if (!head || !body) return;
  head.innerHTML = ''; 
  body.innerHTML = '';

  // TAB: TEACHERS
  if (currentTab === 'teachers') {
    head.innerHTML = `<tr><th>Teacher ID</th><th>Full Name</th><th>Course / Discipline</th><th>Class</th><th>Term</th><th>Location</th><th>Phone</th><th>Actions</th></tr>`;
    
    const list = (db.teachers || []).filter(t => 
      ((t.id || '') + (t.firstName || '') + (t.lastName || '') + (t.courseId || '') + (t.courseName || '') + (t.classSection || '') + (t.building || '') + (t.roomNumber || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="8" class="text-center py-6 text-gray-400">No teacher records found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((t, idx) => `
      <tr>
        <td><strong>${t.id || '-'}</strong></td>
        <td>${t.firstName || ''} ${t.lastName || ''} <br><span class="text-xs text-gray-400">(${t.gender || 'N/A'})</span></td>
        <td>
          <span class="badge badge-purple">${t.courseId || 'ITE-201'}</span>
          <br><span class="text-xs font-semibold text-gray-700">${t.courseName || t.roleOfCourse || 'Web Development'}</span>
        </td>
        <td><span class="badge badge-blue">${t.classSection || 'ITE-Y2S2-A'}</span></td>
        <td>Year ${t.year || 2} / Sem ${t.semester || 2}</td>
        <td><strong>${t.building || 'STEM Building'}</strong><br><span class="text-xs text-gray-500">${t.roomNumber || 'Room 304'}</span></td>
        <td>${t.phone || '-'}</td>
        <td>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteRecord(${idx})">Delete</button>
        </td>
      </tr>
    `).join('');
  } 
  // TAB: STUDENTS
  else if (currentTab === 'students') {
    head.innerHTML = `<tr><th>Student ID</th><th>Khmer Name</th><th>Latin Name</th><th>Gender</th><th>Class</th><th>Student Contact</th><th>Address</th><th>Parent Contact</th><th>Actions</th></tr>`;
    
    let list = (db.students || []).filter(s => 
      ((s.id || '') + (s.batch || '') + (s.khmerName || '') + (s.firstName || '') + (s.lastName || '') + (s.phone || '') + (s.email || '') + (s.currentAddress || '') + (s.parentName || '')).toLowerCase().includes(search)
    );

    if (selectedClass !== 'ALL') {
      list = list.filter(s => s.classCode === selectedClass);
    }

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="9" class="text-center py-6 text-gray-400">No students found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((s, idx) => `
      <tr>
        <td><strong>${s.id}</strong> </td>
        <td>${s.khmerName || '-'}</td>
        <td>${s.firstName || ''} ${s.lastName || ''}</td>
        <td>${s.gender || '-'}</td>
        <td><span class="badge">${s.classCode || 'ITE-Y2S2-A'}</span></td>
        <td>${s.phone || '-'}<br><span class="text-xs text-blue-600">${s.email || ''}</span></td>
        <td>${s.currentAddress || '-'}</td>
        <td>${s.parentName || '-'}<br><span class="text-xs text-gray-500">${s.parentPhone || ''}</span></td>
        <td>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteRecord(${idx})">Delete</button>
        </td>
      </tr>
    `).join('');
  }
  // TAB: CLASSES
  else if (currentTab === 'classes') {
    head.innerHTML = `<tr><th>Section Code</th><th>Department</th><th>Term</th><th>Classroom</th><th>Shift</th><th>Instructor ID</th><th>Actions</th></tr>`;
    
    const list = (db.classes || []).filter(c => 
      ((c.sectionCode || '') + (c.teacherId || '') + (c.department || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="7" class="text-center py-6 text-gray-400">No class sections found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((c, idx) => `
      <tr>
        <td><span class="clickable-link" onclick="openClassModal('${c.sectionCode}')">${c.sectionCode}</span></td>
        <td>${c.department}</td>
        <td>Year ${c.year} Sem ${c.semester}</td>
        <td>${c.classroom}</td>
        <td>${c.shift}</td>
        <td>${c.teacherId}</td>
        <td>
          <button class="btn btn-sm btn-view" onclick="openClassModal('${c.sectionCode}')">Roster</button>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteRecord(${idx})">Delete</button>
        </td>
      </tr>
    `).join('');
  }
  // TAB: COURSES
  else if (currentTab === 'courses') {
    head.innerHTML = `<tr><th>Course ID</th><th>Course Name</th><th>Credits</th><th>Lecture/Lab Hours</th><th>Instructor ID</th><th>Actions</th></tr>`;
    
    // Flatten courses from the segmented database structure
    const allCourses = typeof window.getAllCoursesFlat === 'function' ? window.getAllCoursesFlat(db) : [];
    const list = allCourses.filter(c => 
      ((c.courseId || '') + (c.courseName || '') + (c.instructorId || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">No courses found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((c, idx) => `
      <tr>
        <td><strong>${c.courseId}</strong></td>
        <td>${c.courseName}</td>
        <td>${c.credit} Credits</td>
        <td>${c.lectureHours}L / ${c.labHours}Lab (Yr ${c.year} Sem ${c.semester})</td>
        <td>${c.instructorId}</td>
        <td>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteRecord(${idx})">Delete</button>
        </td>
      </tr>
    `).join('');
  }
  // TAB: GRADES
  else if (currentTab === 'grades') {
    head.innerHTML = `<tr><th>Student ID</th><th>Student Name</th><th>Class</th><th>Course ID</th><th>Raw Score</th><th>Status</th><th>Actions</th></tr>`;
    
    let list = (db.grades || []).filter(g => 
      ((g.studentId || '') + (g.courseId || '') + g.score).toString().toLowerCase().includes(search)
    );

    if (selectedClass !== 'ALL') {
      const enrolledIds = (db.students || []).filter(s => s.classCode === selectedClass).map(s => s.id);
      list = list.filter(g => enrolledIds.includes(g.studentId));
    }

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="7" class="text-center py-6 text-gray-400">No grade records found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((g) => {
      const student = (db.students || []).find(s => s.id === g.studentId) || { firstName: 'Unknown', lastName: '', classCode: '-' };
      
      return `
        <tr>
          <td><strong>${g.studentId}</strong></td>
          <td>${student.firstName} ${student.lastName}</td>
          <td><span class="badge">${student.classCode}</span></td>
          <td><strong>${g.courseId}</strong></td>
          <td><span class="font-bold text-gray-900">${g.score}</span></td>
          <td><span class="badge" style="background:#f1f5f9; color:#475569;">${g.status || 'recorded'}</span></td>
          <td>
            <button class="btn btn-sm btn-edit" onclick="editGradeDirect('${g.studentId}', '${g.courseId}', ${g.score})">Edit</button>
            <button class="btn btn-sm btn-del" onclick="deleteGradeDirect('${g.studentId}', '${g.courseId}')">Delete</button>
          </td>
        </tr>
      `;
    }).join('');
  }
  // TAB: GPA
  else if (currentTab === 'gpa') {
    head.innerHTML = `<tr><th>Student ID</th><th>Student Name</th><th>Class Section</th><th>Total Credits</th><th>Cumulative GPA</th><th>Academic Status</th></tr>`;
    
    let students = db.students || [];
    if (selectedClass !== 'ALL') {
      students = students.filter(s => s.classCode === selectedClass);
    }
    
    students = students.filter(s => 
      ((s.id || '') + (s.firstName || '') + (s.lastName || '') + (s.khmerName || '') + (s.classCode || '')).toLowerCase().includes(search)
    );

    if (students.length === 0) {
      body.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">No students available for GPA calculations.</td></tr>`;
      return;
    }

    const allCourses = typeof window.getAllCoursesFlat === 'function' ? window.getAllCoursesFlat(db) : [];

    body.innerHTML = students.map(s => {
      const sGrades = (db.grades || []).filter(g => g.studentId === s.id);
      let totalCredits = 0;
      let totalPoints = 0;

      sGrades.forEach(g => {
        const course = allCourses.find(c => c.courseId === g.courseId) || { credit: 3 };
        const credit = course.credit;
        // Simple GPA scale conversion estimation helper
        const scoreVal = g.score || 0;
        let point = 0;
        if (scoreVal >= 85) point = 4.0;
        else if (scoreVal >= 80) point = 3.5;
        else if (scoreVal >= 70) point = 3.0;
        else if (scoreVal >= 65) point = 2.5;
        else if (scoreVal >= 50) point = 2.0;
        else point = 0.0;
        
        totalCredits += credit;
        totalPoints += (point * credit);
      });

      const gpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : '--';
      let statusBadge = '<span class="badge" style="background:#f1f5f9; color:#475569;">No Grades</span>';
      if (gpa !== '--') {
        const gpaNum = parseFloat(gpa);
        if (gpaNum >= 3.5) statusBadge = '<span class="badge" style="background:#dcfce7; color:#15803d;">Honor Roll</span>';
        else if (gpaNum >= 2.0) statusBadge = '<span class="badge" style="background:#dbeafe; color:#1d4ed8;">Good Standing</span>';
        else statusBadge = '<span class="badge" style="background:#fee2e2; color:#b91c1c;">Academic Warning</span>';
      }

      return `
        <tr>
          <td><strong>${s.id}</strong></td>
          <td>${s.firstName || ''} ${s.lastName || ''} (${s.khmerName || '-'})</td>
          <td><span class="badge">${s.classCode || '-'}</span></td>
          <td class="font-bold text-gray-700">${totalCredits}</td>
          <td class="font-extrabold text-blue-700 text-base">${gpa}</td>
          <td>${statusBadge}</td>
        </tr>
      `;
    }).join('');
  }
}

function openModal(editIdx = null) {
  const db = safeGetDB();
  editIndex = editIdx;
  const fields = document.getElementById('form-fields');
  const modalTitle = document.getElementById('modal-title');
  if (!fields || !modalTitle) return;
  fields.innerHTML = '';

  if (currentTab === 'teachers') {
    const item = editIdx !== null ? db.teachers[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Teacher Record' : 'Add New Teacher';
    fields.innerHTML = `
      <div class="form-row">
        <div class="form-group"><label>Teacher ID</label><input type="text" id="m-tid" value="${item.id || ''}" required></div>
        <div class="form-group"><label>Gender</label>
          <select id="m-tgender">
            <option ${item.gender === 'Male' ? 'selected' : ''}>Male</option>
            <option ${item.gender === 'Female' ? 'selected' : ''}>Female</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>First Name</label><input type="text" id="m-tfname" value="${item.firstName || ''}" required></div>
        <div class="form-group"><label>Last Name</label><input type="text" id="m-tlname" value="${item.lastName || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Role of Course / Discipline</label><input type="text" id="m-trole" value="${item.roleOfCourse || ''}" required></div>
        <div class="form-group"><label>Phone Number</label><input type="text" id="m-tphone" value="${item.phone || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Birthplace</label><input type="text" id="m-tpob" value="${item.pob || ''}"></div>
        <div class="form-group"><label>Office Room / Building</label><input type="text" id="m-toffice" value="${item.office || ''}"></div>
      </div>
    `;
  }
  else if (currentTab === 'students') {
    const item = editIdx !== null ? db.students[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Student Record' : 'Add New Student';
    
    const classOptions = (db.classes && db.classes.length > 0)
      ? db.classes.map(c => `<option value="${c.sectionCode}" ${item.classCode === c.sectionCode ? 'selected' : ''}>${c.sectionCode}</option>`).join('')
      : `<option value="ITE-Y2S2-A" ${item.classCode === 'ITE-Y2S2-A' ? 'selected' : ''}>ITE-Y2S2-A</option>`;

    fields.innerHTML = `
      <div class="form-row">
        <div class="form-group"><label>Student ID (អត្តលេខ)</label><input type="text" id="m-sid" value="${item.id || ''}" required></div>
        <div class="form-group"><label>Khmer Name (គោត្តនាម-នាម)</label><input type="text" id="m-kname" value="${item.khmerName || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>First Name (Latin)</label><input type="text" id="m-sfname" value="${item.firstName || ''}" required></div>
        <div class="form-group"><label>Last Name (Latin)</label><input type="text" id="m-slname" value="${item.lastName || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Gender (ភេទ)</label>
          <select id="m-sgender">
            <option value="ស្រី" ${item.gender === 'ស្រី' ? 'selected' : ''}>ស្រី (Female)</option>
            <option value="ប្រុស" ${item.gender === 'ប្រុស' ? 'selected' : ''}>ប្រុស (Male)</option>
          </select>
        </div>
        <div class="form-group"><label>Date of Birth</label><input type="date" id="m-sdob" value="${item.dob || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Student Phone</label><input type="text" id="m-sphone" value="${item.phone || ''}"></div>
        <div class="form-group"><label>Place of Birth</label><input type="text" id="m-spob" value="${item.pob || ''}"></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Class Section (ថ្នាក់សិក្សា)</label>
          <select id="m-sclass">${classOptions}</select>
        </div>
        <div class="form-group"><label>Current Address</label><input type="text" id="m-saddress" value="${item.currentAddress || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Parent Name</label><input type="text" id="m-sparent" value="${item.parentName || ''}" required></div>
        <div class="form-group"><label>Parent Phone</label><input type="text" id="m-sparentphone" value="${item.parentPhone || ''}" required></div>
      </div>
    `;
  }
  else if (currentTab === 'classes') {
    const item = editIdx !== null ? db.classes[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Class Section' : 'Add Class Section';
    const teacherOptions = (db.teachers || []).map(t => `<option value="${t.id}" ${item.teacherId === t.id ? 'selected' : ''}>${t.firstName} ${t.lastName} (${t.id})</option>`).join('');

    fields.innerHTML = `
      <div class="form-row">
        <div class="form-group"><label>Section Code</label><input type="text" id="m-ccode" value="${item.sectionCode || ''}" required placeholder="e.g. ITE-Y2S2-A"></div>
        <div class="form-group"><label>Department</label><input type="text" id="m-cdept" value="${item.department || 'Information Technology Engineering'}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Year</label><input type="number" min="1" max="4" id="m-cyear" value="${item.year || 2}" required></div>
        <div class="form-group"><label>Semester</label><input type="number" min="1" max="2" id="m-csem" value="${item.semester || 2}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Classroom</label><input type="text" id="m-croom" value="${item.classroom || 'Lab 4, STEM Bldg'}" required></div>
        <div class="form-group"><label>Shift</label>
          <select id="m-cshift">
            <option ${item.shift === 'Morning' ? 'selected' : ''}>Morning</option>
            <option ${item.shift === 'Afternoon' ? 'selected' : ''}>Afternoon</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Assigned Teacher ID</label><select id="m-cteacher">${teacherOptions}</select></div>
    `;
  }
  else if (currentTab === 'courses') {
    const allCourses = typeof window.getAllCoursesFlat === 'function' ? window.getAllCoursesFlat(db) : [];
    const item = editIdx !== null ? allCourses[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Course' : 'Add New Course';
    const teacherOptions = (db.teachers || []).map(t => `<option value="${t.id}" ${item.instructorId === t.id ? 'selected' : ''}>${t.firstName} ${t.lastName} (${t.id})</option>`).join('');

    fields.innerHTML = `
      <div class="form-row">
        <div class="form-group"><label>Course ID</label><input type="text" id="m-crsid" value="${item.courseId || ''}" required placeholder="e.g. PROG-202"></div>
        <div class="form-group"><label>Course Name</label><input type="text" id="m-crsname" value="${item.courseName || ''}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Credit Hours</label><input type="number" step="0.5" id="m-crscredit" value="${item.credit || 3.0}" required></div>
        <div class="form-group"><label>Lecture Hours</label><input type="number" step="0.5" id="m-crslec" value="${item.lectureHours || 1.5}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Lab Hours</label><input type="number" step="0.5" id="m-crslab" value="${item.labHours || 2}" required></div>
        <div class="form-group"><label>Year (1-4)</label><input type="number" min="1" max="4" id="m-crsyear" value="${item.year || 2}" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Semester (1-2)</label><input type="number" min="1" max="2" id="m-crssem" value="${item.semester || 2}" required></div>
        <div class="form-group"><label>Instructor ID</label><select id="m-crsteacher">${teacherOptions}</select></div>
      </div>
    `;
  }

  document.getElementById('modal')?.classList.add('active');
}

function closeModal() { 
  document.getElementById('modal')?.classList.remove('active'); 
}

function handleFormSubmit(e) {
  e.preventDefault();
  const db = safeGetDB();

  if (currentTab === 'teachers') {
    const rec = {
      id: document.getElementById('m-tid').value,
      firstName: document.getElementById('m-tfname').value,
      lastName: document.getElementById('m-tlname').value,
      gender: document.getElementById('m-tgender').value,
      phone: document.getElementById('m-tphone').value,
      roleOfCourse: document.getElementById('m-trole').value,
      pob: document.getElementById('m-tpob').value,
      office: document.getElementById('m-toffice').value
    };
    if (editIndex !== null) db.teachers[editIndex] = { ...db.teachers[editIndex], ...rec };
    else { db.teachers = db.teachers || []; db.teachers.push(rec); }
  }
  else if (currentTab === 'students') {
    const rec = {
      id: document.getElementById('m-sid').value,
      khmerName: document.getElementById('m-kname').value,
      firstName: document.getElementById('m-sfname').value,
      lastName: document.getElementById('m-slname').value,
      gender: document.getElementById('m-sgender').value,
      dob: document.getElementById('m-sdob').value,
      phone: document.getElementById('m-sphone').value,
      pob: document.getElementById('m-spob').value,
      classCode: document.getElementById('m-sclass').value,
      currentAddress: document.getElementById('m-saddress').value,
      parentName: document.getElementById('m-sparent').value,
      parentPhone: document.getElementById('m-sparentphone').value,
      status: "Active",
      enrolledDate: new Date().toISOString().split('T')[0]
    };
    if (editIndex !== null) db.students[editIndex] = { ...db.students[editIndex], ...rec };
    else { db.students = db.students || []; db.students.push(rec); }
  }
  else if (currentTab === 'classes') {
    const rec = {
      sectionCode: document.getElementById('m-ccode').value,
      college: "វិស្វកម្ម",
      department: document.getElementById('m-cdept').value,
      year: parseInt(document.getElementById('m-cyear').value) || 1,
      semester: parseInt(document.getElementById('m-csem').value) || 1,
      classroom: document.getElementById('m-croom').value,
      shift: document.getElementById('m-cshift').value,
      maxStudents: 40,
      teacherId: document.getElementById('m-cteacher').value
    };
    if (editIndex !== null) db.classes[editIndex] = { ...db.classes[editIndex], ...rec };
    else { db.classes = db.classes || []; db.classes.push(rec); }
    populateClassFilter();
  }
  else if (currentTab === 'courses') {
    const yr = parseInt(document.getElementById('m-crsyear').value) || 1;
    const sem = parseInt(document.getElementById('m-crssem').value) || 1;
    const keyMap = {
      "1-1": "year1SemesterI", "1-2": "year1SemesterII",
      "2-1": "year2SemesterI", "2-2": "year2SemesterII",
      "3-1": "year3SemesterI", "3-2": "year3SemesterII",
      "4-1": "year4SemesterI", "4-2": "year4SemesterII"
    };
    const targetKey = keyMap[`${yr}-${sem}`] || "year2SemesterII";
    if (!db.courses[targetKey]) db.courses[targetKey] = [];

    const rec = {
      courseId: document.getElementById('m-crsid').value,
      courseName: document.getElementById('m-crsname').value,
      credit: parseFloat(document.getElementById('m-crscredit').value) || 3.0,
      lectureHours: parseFloat(document.getElementById('m-crslec').value) || 1.5,
      labHours: parseFloat(document.getElementById('m-crslab').value) || 2,
      instructorId: document.getElementById('m-crsteacher').value
    };

    if (editIndex !== null) {
      // Find and update across flattened or segmented array
      const allCourses = window.getAllCoursesFlat(db);
      const target = allCourses[editIndex];
      if (target) {
        const oldKey = keyMap[`${target.year}-${target.semester}`];
        db.courses[oldKey] = db.courses[oldKey].filter(c => c.courseId !== target.courseId);
        db.courses[targetKey].push(rec);
      }
    } else {
      db.courses[targetKey].push(rec);
    }
  }

  safeSaveDB(db);
  closeModal();
  renderAdminTable();
}

function deleteRecord(idx) {
  if (!confirm("Are you sure you want to delete this record?")) return;
  const db = safeGetDB();
  if (currentTab === 'teachers' && db.teachers) db.teachers.splice(idx, 1);
  else if (currentTab === 'students' && db.students) db.students.splice(idx, 1);
  else if (currentTab === 'classes' && db.classes) { db.classes.splice(idx, 1); populateClassFilter(); }
  else if (currentTab === 'courses' && db.courses) {
    const allCourses = window.getAllCoursesFlat(db);
    const target = allCourses[idx];
    if (target) {
      const keyMap = {
        "1-1": "year1SemesterI", "1-2": "year1SemesterII",
        "2-1": "year2SemesterI", "2-2": "year2SemesterII",
        "3-1": "year3SemesterI", "3-2": "year3SemesterII",
        "4-1": "year4SemesterI", "4-2": "year4SemesterII"
      };
      const key = keyMap[`${target.year}-${target.semester}`];
      if (key && db.courses[key]) {
        db.courses[key] = db.courses[key].filter(c => c.courseId !== target.courseId);
      }
    }
  }
  
  safeSaveDB(db);
  renderAdminTable();
}

function editGradeDirect(studentId, courseId, currentScore) {
  const newScore = prompt("Enter new score (0-100):", currentScore);
  if (newScore !== null && !isNaN(newScore) && newScore.trim() !== '') {
    const scoreNum = parseFloat(newScore);
    if (scoreNum >= 0 && scoreNum <= 100) {
      const db = safeGetDB();
      const gradeObj = (db.grades || []).find(g => g.studentId === studentId && g.courseId === courseId);
      if (gradeObj) {
        gradeObj.score = scoreNum;
        safeSaveDB(db);
        renderAdminTable();
      }
    } else {
      alert("Score must be between 0 and 100.");
    }
  }
}

function deleteGradeDirect(studentId, courseId) {
  if (confirm("Delete this grade entry?")) {
    const db = safeGetDB();
    db.grades = (db.grades || []).filter(g => !(g.studentId === studentId && g.courseId === courseId));
    safeSaveDB(db);
    renderAdminTable();
  }
}

function openClassModal(sectionCode) {
  const db = safeGetDB();
  const classObj = (db.classes || []).find(c => c.sectionCode === sectionCode);
  const studentsInClass = (db.students || []).filter(s => s.classCode === sectionCode);
  const teacher = classObj ? (db.teachers || []).find(t => t.id === classObj.teacherId) : null;

  const titleElem = document.getElementById('cd-khmer-title');
  const subElem = document.getElementById('cd-teacher-sub');
  if (titleElem) titleElem.textContent = `បញ្ជីឈ្មោះនិស្សិតថ្នាក់ - ${sectionCode}`;
  if (subElem) {
    subElem.textContent = classObj 
      ? `លោកគ្រូ/អ្នកគ្រូទទួលបន្ទុក: ${teacher ? teacher.firstName + ' ' + teacher.lastName : classObj.teacherId} | បន្ទប់: ${classObj.classroom} (${classObj.shift})` 
      : '';
  }

  const listTbody = document.getElementById('cd-student-list');
  if (listTbody) {
    if (studentsInClass.length === 0) {
      listTbody.innerHTML = `<tr><td colspan="9" class="text-center py-4">គ្មានទិន្នន័យនិស្សិតក្នុងថ្នាក់នេះទេ</td></tr>`;
    } else {
      listTbody.innerHTML = studentsInClass.map((s, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${s.id}</strong></td>
          <td>${s.khmerName || '-'}</td>
          <td>${s.firstName || ''} ${s.lastName || ''}</td>
          <td>${s.gender || '-'}</td>
          <td>${s.phone || '-'}</td>
          <td>${s.currentAddress || '-'}</td>
          <td>${s.parentName || '-'}</td>
          <td>${s.parentPhone || '-'}</td>
        </tr>
      `).join('');
    }
  }

  document.getElementById('class-details-modal')?.classList.add('active');
}

function closeClassModal() {
  document.getElementById('class-details-modal')?.classList.remove('active');
}

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
  populateClassFilter();
  renderAdminTable();
});