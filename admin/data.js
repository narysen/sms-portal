// ==========================================
// FULL INTEGRATED FRONTEND API CONNECTOR (data.js)
// ==========================================

let currentTab = 'students';
let editIndex = null;
let cachedDB = { 
  teachers: [], 
  students: [], 
  classes: [], 
  courses: {
    year1SemesterI: [], year1SemesterII: [],
    year2SemesterI: [], year2SemesterII: [],
    year3SemesterI: [], year3SemesterII: [],
    year4SemesterI: [], year4SemesterII: []
  }, 
  grades: [], 
  metadata: {} 
};

// Flatten structured courses for table rendering & selection
window.getAllCoursesFlat = function(db) {
  if (!db.courses) return [];
  let flat = [];
  const semesters = [
    { key: 'year1SemesterI', yr: 1, sem: 1 }, { key: 'year1SemesterII', yr: 1, sem: 2 },
    { key: 'year2SemesterI', yr: 2, sem: 1 }, { key: 'year2SemesterII', yr: 2, sem: 2 },
    { key: 'year3SemesterI', yr: 3, sem: 1 }, { key: 'year3SemesterII', yr: 3, sem: 2 },
    { key: 'year4SemesterI', yr: 4, sem: 1 }, { key: 'year4SemesterII', yr: 4, sem: 2 }
  ];
  semesters.forEach(s => {
    if (db.courses[s.key] && Array.isArray(db.courses[s.key])) {
      db.courses[s.key].forEach(c => {
        flat.push({ ...c, year: s.yr, semester: s.sem });
      });
    }
  });
  return flat;
};

// Fetch complete database state from backend server on load
async function fetchServerData() {
  try {
    const [metaRes, studentsRes, teachersRes, classesRes, coursesRes, gradesRes] = await Promise.all([
      fetch('http://localhost:3000/api/metadata'),
      fetch('http://localhost:3000/api/students'),
      fetch('http://localhost:3000/api/teachers'),
      fetch('http://localhost:3000/api/classes'),
      fetch('http://localhost:3000/api/courses'),
      fetch('http://localhost:3000/api/grades')
    ]);

    cachedDB.metadata = await metaRes.json();
    cachedDB.students = await studentsRes.json();
    cachedDB.teachers = await teachersRes.json();
    cachedDB.classes = await classesRes.json();
    cachedDB.grades = await gradesRes.json();
    
    const rawCourses = await coursesRes.json();
    cachedDB.courses = {
      year1SemesterI: [], year1SemesterII: [],
      year2SemesterI: [], year2SemesterII: rawCourses, 
      year3SemesterI: [], year3SemesterII: [],
      year4SemesterI: [], year4SemesterII: []
    };

    populateClassFilter();
    renderAdminTable();
  } catch (error) {
    console.error('Failed to connect to backend server:', error);
  }
}

function safeGetDB() {
  return cachedDB;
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
    db.classes.map(c => `<option value="${c.section_code || c.sectionCode}">${c.section_code || c.sectionCode}</option>`).join('');
}

function switchAdminTab(tab, evt) {
  currentTab = tab;
  document.querySelectorAll('.sidebar .nav-btn').forEach(btn => btn.classList.remove('active'));
  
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
    students: "Register new students, update addresses, contact details, email info, and assign active classes.",
    classes: "Configure class sections, schedule classrooms, shifts, college metadata, max student capacity, and assigned advisors.",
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
    head.innerHTML = `<tr><th>Teacher ID</th><th>Full Name</th><th>Gender</th><th>Department</th><th>Phone</th><th>Office</th><th>Email</th><th>Actions</th></tr>`;
    
    const list = (db.teachers || []).filter(t => 
      ((t.id || '') + (t.first_name || '') + (t.last_name || '') + (t.department || '') + (t.phone || '') + (t.email || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="8" class="text-center py-6 text-gray-400">No teacher records found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((t, idx) => `
      <tr>
        <td><strong>${t.id || '-'}</strong></td>
        <td>${t.first_name || ''} ${t.last_name || ''} <br><span class="text-xs text-gray-400">(${t.khmer_name || 'N/A'})</span></td>
        <td>${t.gender || '-'}</td>
        <td><span class="badge" style="background:#e0f2fe; color:#0369a1;">${t.department || 'N/A'}</span></td>
        <td>${t.phone || '-'}</td>
        <td><strong>${t.office || '-'}</strong></td>
        <td><span class="text-xs text-blue-600 font-medium">${t.email || '-'}</span></td>
        <td>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteTeacher('${t.id}')">Delete</button>
        </td>
      </tr>
    `).join('');
  } 
  // TAB: STUDENTS
  else if (currentTab === 'students') {
    head.innerHTML = `<tr><th>Student ID</th><th>Khmer Name</th><th>Latin Name</th><th>Gender</th><th>Class</th><th>Student Contact</th><th>Address</th><th>Email</th><th>Actions</th></tr>`;
    
    let list = (db.students || []).filter(s => 
      ((s.id || '') + (s.khmer_name || '') + (s.first_name || '') + (s.last_name || '') + (s.phone || '') + (s.current_address || '')).toLowerCase().includes(search)
    );

    if (selectedClass !== 'ALL') {
      list = list.filter(s => s.class_code === selectedClass);
    }

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="9" class="text-center py-6 text-gray-400">No students found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((s, idx) => `
      <tr>
        <td><strong>${s.id}</strong></td>
        <td>${s.khmer_name || '-'}</td>
        <td>${s.first_name || ''} ${s.last_name || ''}</td>
        <td>${s.gender || '-'}</td>
        <td><span class="badge">${s.class_code || '-'}</span></td>
        <td>${s.phone || '-'}</td>
        <td>${s.current_address || '-'}</td>
        <td><span class="text-xs text-blue-600 font-medium">${s.email || '-'}</span></td>
        <td>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteStudent('${s.id}')">Delete</button>
        </td>
      </tr>
    `).join('');
  }
  // TAB: CLASSES
  else if (currentTab === 'classes') {
    head.innerHTML = `<tr><th>Section Code</th><th>College</th><th>Department</th><th>Term</th><th>Classroom</th><th>Shift</th><th>Max Students</th><th>Teacher ID</th><th>Actions</th></tr>`;
    
    const list = (db.classes || []).filter(c => 
      ((c.section_code || '') + (c.department || '') + (c.college || '') + (c.teacher_id || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="9" class="text-center py-6 text-gray-400">No class sections found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((c, idx) => `
      <tr>
        <td><span class="clickable-link" onclick="openClassModal('${c.section_code}')"><strong>${c.section_code}</strong></span></td>
        <td>${c.college || '-'}</td>
        <td>${c.department || '-'}</td>
        <td>Year ${c.year} Sem ${c.semester}</td>
        <td>${c.classroom || '-'}</td>
        <td>${c.shift || '-'}</td>
        <td>${c.max_students || '-'}</td>
        <td>${c.teacher_id ? `<span class="badge" style="background:#e0f2fe; color:#0369a1;">${c.teacher_id}</span>` : '<span class="text-gray-400 text-xs">NULL</span>'}</td>
        <td>
          <button class="btn btn-sm btn-view" onclick="openClassModal('${c.section_code}')">Roster</button>
          <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
          <button class="btn btn-sm btn-del" onclick="deleteClass('${c.section_code}')">Delete</button>
        </td>
      </tr>
    `).join('');
  }
  // TAB: COURSES
  else if (currentTab === 'courses') {
    head.innerHTML = `<tr><th>Course ID</th><th>Course Name</th><th>Credits</th><th>Lecture / Lab</th><th>Instructor</th><th>Actions</th></tr>`;
    
    const allCourses = window.getAllCoursesFlat(db);
    const list = allCourses.filter(c => 
      ((c.course_id || c.courseId || '') + (c.course_name || c.courseName || '') + (c.instructor_first || '') + (c.instructor_last || '')).toLowerCase().includes(search)
    );

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">No courses found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((c, idx) => {
      const instructorName = (c.instructor_first || c.instructor_last) 
        ? `${c.instructor_first || ''} ${c.instructor_last || ''}`.trim() 
        : '<span class="text-gray-400 italic">Unassigned</span>';

      return `
        <tr>
          <td><strong>${c.course_id || c.courseId}</strong></td>
          <td>${c.course_name || c.courseName}</td>
          <td>${c.credit}</td>
          <td>${c.lecture_hours || c.lectureHours || 0}h / ${c.lab_hours || c.labHours || 0}h</td>
          <td>${instructorName}</td>
          <td>
            <button class="btn btn-sm btn-edit" onclick="openModal(${idx})">Edit</button>
            <button class="btn btn-sm btn-del" onclick="deleteCourse('${c.course_id || c.courseId}')">Delete</button>
          </td>
        </tr>
      `;
    }).join('');
  }
  // TAB: GRADES
  else if (currentTab === 'grades') {
    head.innerHTML = `<tr><th>Student ID</th><th>Student Name</th><th>Class</th><th>Course ID</th><th>Raw Score</th><th>Status</th><th>Actions</th></tr>`;
    
    let list = (db.grades || []).filter(g => 
      ((g.student_id || g.studentId || '') + (g.course_id || g.COURSEID || '') + (g.score || g.RAWSCORE || '')).toLowerCase().includes(search)
    );

    if (selectedClass !== 'ALL') {
      list = list.filter(g => (g.class || g.CLASS) === selectedClass);
    }

    if (list.length === 0) {
      body.innerHTML = `<tr><td colspan="7" class="text-center py-6 text-gray-400">No grade records found.</td></tr>`;
      return;
    }

    body.innerHTML = list.map((g, idx) => {
      const studentId = g.student_id || g.studentId || '';
      const studentObj = (db.students || []).find(s => s.id === studentId);
      const studentName = studentObj ? `${studentObj.first_name || ''} ${studentObj.last_name || ''}` : (g.student_name || 'N/A');
      const className = g.class || g.CLASS || (studentObj ? studentObj.class_code : '-');
      const courseId = g.course_id || g.COURSEID || '';
      const scoreVal = g.score !== undefined ? g.score : (g.RAWSCORE !== undefined ? g.RAWSCORE : 0);
      
      const statusVal = calculateStatus(scoreVal);

      return `
        <tr>
          <td><strong>${studentId}</strong></td>
          <td>${studentName}</td>
          <td><span class="badge">${className}</span></td>
          <td>${courseId}</td>
          <td><strong>${scoreVal}</strong></td>
          <td><span class="badge" style="background:#f1f5f9; color:#475569;">${statusVal}</span></td>
          <td>
            <button class="btn btn-sm btn-edit" onclick="openGradeModal(${idx})">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }
  // TAB: GPA
  else if (currentTab === 'gpa') {
    head.innerHTML = `<tr><th>Student ID</th><th>Student Name</th><th>Class Section</th><th>Total Credits</th><th>Cumulative GPA</th><th>Grade</th></tr>`;
    
    let students = db.students || [];
    if (selectedClass !== 'ALL') {
      students = students.filter(s => s.class_code === selectedClass);
    }
    
    students = students.filter(s => 
      ((s.id || '') + (s.first_name || '') + (s.last_name || '') + (s.class_code || '')).toLowerCase().includes(search)
    );

    if (students.length === 0) {
      body.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">No students available.</td></tr>`;
      return;
    }

    body.innerHTML = students.map(s => `
      <tr>
        <td><strong>${s.id}</strong></td>
        <td>${s.first_name || ''} ${s.last_name || ''} (${s.khmer_name || '-'})</td>
        <td><span class="badge">${s.class_code || '-'}</span></td>
        <td>${s.total_credits || 0}</td>
        <td><strong>${(s.cumulative_gpa !== undefined && s.cumulative_gpa !== null) ? Number(s.cumulative_gpa).toFixed(2) : '0.00'}</strong></td>
        <td><span class="badge" style="background:#e0f2fe; color:#0369a1;">${s.grade || 'N/A'}</span></td>
      </tr>
    `).join('');
  }
}

function calculateStatus(score) {
  const val = parseFloat(score) || 0;
  if (val >= 80 && val <= 100) return 'Excellent';
  if (val >= 40 && val <= 79) return 'Good';
  return 'Poor/Bad';
}

function updateAutoStatus(score) {
  const statusInput = document.getElementById('m-gstatus');
  if (statusInput) {
    statusInput.value = calculateStatus(score);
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

    fields.style.display = 'grid';
    fields.style.gridTemplateColumns = '1fr 1fr';
    fields.style.gap = '12px';

    fields.innerHTML = `
      <div class="form-group">
        <label>Teacher ID</label>
        <input type="text" id="m-tid" value="${item.id || ''}" ${editIdx !== null ? 'readonly' : ''} required>
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="m-tpass" value="${item.password || '123456'}" required>
      </div>
      <div class="form-group">
        <label>First Name</label>
        <input type="text" id="m-tfname" value="${item.first_name || ''}" required>
      </div>
      <div class="form-group">
        <label>Last Name</label>
        <input type="text" id="m-tlname" value="${item.last_name || ''}" required>
      </div>
      <div class="form-group">
        <label>Khmer Name</label>
        <input type="text" id="m-tkname" value="${item.khmer_name || ''}">
      </div>
      <div class="form-group">
        <label>Gender</label>
        <select id="m-tgender">
          <option value="Male" ${item.gender === 'Male' ? 'selected' : ''}>Male</option>
          <option value="Female" ${item.gender === 'Female' ? 'selected' : ''}>Female</option>
        </select>
      </div>
      <div class="form-group">
        <label>Department</label>
        <input type="text" id="m-tdepartment" value="${item.department || 'Information Technology Engineering (ITE)'}" required>
      </div>
      <div class="form-group">
        <label>Date of Birth</label>
        <input type="date" id="m-tdob" value="${item.dob || ''}">
      </div>
      <div class="form-group">
        <label>Place of Birth</label>
        <input type="text" id="m-tpob" value="${item.pob || ''}">
      </div>
      <div class="form-group">
        <label>Phone Number</label>
        <input type="text" id="m-tphone" value="${item.phone || ''}">
      </div>
      <div class="form-group">
        <label>Office</label>
        <input type="text" id="m-toffice" value="${item.office || ''}">
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Email</label>
        <input type="email" id="m-temail" value="${item.email || ''}">
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Current Address</label>
        <input type="text" id="m-taddress" value="${item.current_address || ''}">
      </div>
    `;
  }
  else if (currentTab === 'students') {
    const item = editIdx !== null ? db.students[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Student Record' : 'Add New Student';
    
    const classOptions = (db.classes && db.classes.length > 0)
      ? db.classes.map(c => `<option value="${c.section_code}" ${item.class_code === c.section_code ? 'selected' : ''}>${c.section_code}</option>`).join('')
      : `<option value="">No Classes Found</option>`;

    fields.style.display = 'grid';
    fields.style.gridTemplateColumns = '1fr 1fr';
    fields.style.gap = '12px';

    fields.innerHTML = `
      <div class="form-group">
        <label>Student ID</label>
        <input type="text" id="m-sid" value="${item.id || ''}" ${editIdx !== null ? 'readonly' : ''} required>
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="m-spass" value="${item.password || '123456'}" required>
      </div>
      <div class="form-group">
        <label>Gender</label>
        <select id="m-sgender">
          <option value="Male" ${item.gender === 'Male' ? 'selected' : ''}>Male</option>
          <option value="Female" ${item.gender === 'Female' ? 'selected' : ''}>Female</option>
        </select>
      </div>
      <div class="form-group">
        <label>Khmer Name</label>
        <input type="text" id="m-kname" value="${item.khmer_name || ''}">
      </div>
      <div class="form-group">
        <label>First Name</label>
        <input type="text" id="m-sfname" value="${item.first_name || ''}" required>
      </div>
      <div class="form-group">
        <label>Last Name</label>
        <input type="text" id="m-slname" value="${item.last_name || ''}" required>
      </div>
      <div class="form-group">
        <label>Class Section</label>
        <select id="m-sclass">${classOptions}</select>
      </div>
      <div class="form-group">
        <label>Phone Number</label>
        <input type="text" id="m-sphone" value="${item.phone || ''}">
      </div>
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="m-semail" value="${item.email || ''}">
      </div>
      <div class="form-group">
        <label>Date of Birth</label>
        <input type="date" id="m-sdob" value="${item.dob || ''}">
      </div>
      <div class="form-group">
        <label>Place of Birth (POB)</label>
        <input type="text" id="m-spob" value="${item.pob || ''}">
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Current Address</label>
        <input type="text" id="m-saddress" value="${item.current_address || ''}">
      </div>
      <div class="form-group">
        <label>Father Name</label>
        <input type="text" id="m-fatherName" value="${item.father_name || ''}">
      </div>
      <div class="form-group">
        <label>Father Contact</label>
        <input type="text" id="m-fatherContact" value="${item.father_contact || ''}">
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Father Current Address</label>
        <input type="text" id="m-fatherCurrentAddress" value="${item.father_current_address || ''}">
      </div>
      <div class="form-group">
        <label>Mother Name</label>
        <input type="text" id="m-motherName" value="${item.mother_name || ''}">
      </div>
      <div class="form-group">
        <label>Mother Contact</label>
        <input type="text" id="m-motherContact" value="${item.mother_contact || ''}">
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Mother Current Address</label>
        <input type="text" id="m-motherCurrentAddress" value="${item.mother_current_address || ''}">
      </div>
    `;
  }
  else if (currentTab === 'classes') {
    const item = editIdx !== null ? db.classes[editIdx] : {};
    modalTitle.textContent = editIdx !== null ? 'Edit Class Section' : 'Add New Class Section';
    
    const teacherOptions = (db.teachers && db.teachers.length > 0)
      ? `<option value="">-- None (NULL) --</option>` + db.teachers.map(t => `<option value="${t.id}" ${item.teacher_id === t.id ? 'selected' : ''}>${t.id} - ${t.first_name || ''} ${t.last_name || ''}</option>`).join('')
      : `<option value="">No Teachers Found</option>`;

    fields.style.display = 'grid';
    fields.style.gridTemplateColumns = '1fr 1fr';
    fields.style.gap = '12px';

    fields.innerHTML = `
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Section Code</label>
        <input type="text" id="m-sectionCode" value="${item.section_code || ''}" ${editIdx !== null ? 'readonly' : ''} placeholder="e.g. ITE-Y1S1-A" required>
      </div>
      <div class="form-group">
        <label>College</label>
        <input type="text" id="m-college" value="${item.college || 'វិស្វកម្ម'}" placeholder="e.g. វិស្វកម្ម" required>
      </div>
      <div class="form-group">
        <label>Department</label>
        <input type="text" id="m-department" value="${item.department || 'Information Technology Engineering'}" required>
      </div>
      <div class="form-group">
        <label>Year</label>
        <select id="m-classYear">
          <option value="1" ${item.year === 1 ? 'selected' : ''}>Year 1</option>
          <option value="2" ${item.year === 2 ? 'selected' : ''}>Year 2</option>
          <option value="3" ${item.year === 3 ? 'selected' : ''}>Year 3</option>
          <option value="4" ${item.year === 4 ? 'selected' : ''}>Year 4</option>
        </select>
      </div>
      <div class="form-group">
        <label>Semester</label>
        <select id="m-classSem">
          <option value="1" ${item.semester === 1 ? 'selected' : ''}>Semester 1</option>
          <option value="2" ${item.semester === 2 ? 'selected' : ''}>Semester 2</option>
        </select>
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Classroom</label>
        <input type="text" id="m-classroom" value="${item.classroom || ''}" placeholder="e.g. Lab 2, STEM Bldg">
      </div>
      <div class="form-group">
        <label>Shift</label>
        <select id="m-classShift">
          <option value="Morning" ${item.shift === 'Morning' ? 'selected' : ''}>Morning</option>
          <option value="Afternoon" ${item.shift === 'Afternoon' ? 'selected' : ''}>Afternoon</option>
          <option value="Evening" ${item.shift === 'Evening' ? 'selected' : ''}>Evening</option>
        </select>
      </div>
      <div class="form-group">
        <label>Max Students</label>
        <input type="number" id="m-maxStudents" value="${item.max_students || 40}" required>
      </div>
      <div class="form-group" style="grid-column: 1 / -1;">
        <label>Assigned Teacher (Advisor/Coordinator)</label>
        <select id="m-teacherId">${teacherOptions}</select>
      </div>
    `;
  }

  document.getElementById('modal')?.classList.add('active');
}

function openGradeModal(idx) {
  const db = safeGetDB();
  editIndex = idx;
  const item = (db.grades || [])[idx] || {};
  
  const fields = document.getElementById('form-fields');
  const modalTitle = document.getElementById('modal-title');
  if (!fields || !modalTitle) return;

  modalTitle.textContent = 'Edit Score Record';
  fields.style.display = 'grid';
  fields.style.gridTemplateColumns = '1fr 1fr';
  fields.style.gap = '12px';

  const currentScore = item.score !== undefined ? item.score : (item.RAWSCORE !== undefined ? item.RAWSCORE : 0);
  const currentStatus = calculateStatus(currentScore);

  fields.innerHTML = `
    <div class="form-group">
      <label>Student ID</label>
      <input type="text" id="m-gstudentId" value="${item.student_id || item.studentId || ''}" readonly required>
    </div>
    <div class="form-group">
      <label>Course ID</label>
      <input type="text" id="m-gcourseId" value="${item.course_id || item.COURSEID || ''}" readonly required>
    </div>
    <div class="form-group">
      <label>Raw Score</label>
      <input type="number" step="0.01" id="m-gscore" value="${currentScore}" oninput="updateAutoStatus(this.value)" required>
    </div>
    <div class="form-group">
      <label>Status</label>
      <input type="text" id="m-gstatus" value="${currentStatus}" readonly>
    </div>
  `;

  document.getElementById('modal')?.classList.add('active');
}

function closeModal() { 
  document.getElementById('modal')?.classList.remove('active'); 
}

async function handleFormSubmit(e) {
  e.preventDefault();

  if (currentTab === 'teachers') {
    const rec = {
      id: document.getElementById('m-tid').value,
      password: document.getElementById('m-tpass').value,
      first_name: document.getElementById('m-tfname').value,
      last_name: document.getElementById('m-tlname').value,
      khmer_name: document.getElementById('m-tkname').value,
      gender: document.getElementById('m-tgender').value,
      department: document.getElementById('m-tdepartment').value,
      dob: document.getElementById('m-tdob').value,
      pob: document.getElementById('m-tpob').value,
      phone: document.getElementById('m-tphone').value,
      office: document.getElementById('m-toffice').value,
      email: document.getElementById('m-temail').value,
      current_address: document.getElementById('m-taddress').value
    };

    const url = editIndex !== null 
      ? `http://localhost:3000/api/teachers/${rec.id}` 
      : 'http://localhost:3000/api/teachers';
    const method = editIndex !== null ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    });

    if (response.ok) {
      closeModal();
      await fetchServerData();
    } else {
      const err = await response.json();
      alert(err.error || 'Operation failed');
    }
  }
  else if (currentTab === 'students') {
    const rec = {
      id: document.getElementById('m-sid').value,
      password: document.getElementById('m-spass').value,
      khmer_name: document.getElementById('m-kname').value,
      first_name: document.getElementById('m-sfname').value,
      last_name: document.getElementById('m-slname').value,
      gender: document.getElementById('m-sgender').value,
      dob: document.getElementById('m-sdob').value,
      pob: document.getElementById('m-spob').value,
      phone: document.getElementById('m-sphone').value,
      email: document.getElementById('m-semail').value,
      class_code: document.getElementById('m-sclass').value,
      current_address: document.getElementById('m-saddress').value,
      father_name: document.getElementById('m-fatherName').value,
      father_current_address: document.getElementById('m-fatherCurrentAddress').value,
      father_contact: document.getElementById('m-fatherContact').value,
      mother_name: document.getElementById('m-motherName').value,
      mother_current_address: document.getElementById('m-motherCurrentAddress').value,
      mother_contact: document.getElementById('m-motherContact').value,
      status: 'Active'
    };

    const url = editIndex !== null 
      ? `http://localhost:3000/api/students/${rec.id}` 
      : 'http://localhost:3000/api/students';
    const method = editIndex !== null ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    });

    if (response.ok) {
      closeModal();
      await fetchServerData();
    } else {
      const err = await response.json();
      alert(err.error || 'Operation failed');
    }
  }
  else if (currentTab === 'classes') {
    const rec = {
      section_code: document.getElementById('m-sectionCode').value.trim(),
      college: document.getElementById('m-college').value.trim(),
      department: document.getElementById('m-department').value.trim(),
      classroom: document.getElementById('m-classroom').value.trim(),
      year: parseInt(document.getElementById('m-classYear').value, 10),
      semester: parseInt(document.getElementById('m-classSem').value, 10),
      shift: document.getElementById('m-classShift').value,
      max_students: parseInt(document.getElementById('m-maxStudents').value, 10) || 40,
      teacher_id: document.getElementById('m-teacherId').value || null
    };

    const url = editIndex !== null 
      ? `http://localhost:3000/api/classes/${rec.section_code}` 
      : 'http://localhost:3000/api/classes';
    const method = editIndex !== null ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    });

    if (response.ok) {
      closeModal();
      await fetchServerData();
    } else {
      const err = await response.json();
      alert(err.error || 'Operation failed');
    }
  }
  else if (currentTab === 'grades') {
    const studentId = document.getElementById('m-gstudentId').value;
    const courseId = document.getElementById('m-gcourseId').value;
    const scoreVal = parseFloat(document.getElementById('m-gscore').value) || 0;
    
    const rec = {
      score: scoreVal,
      status: calculateStatus(scoreVal)
    };

    const response = await fetch(`http://localhost:3000/api/grades/${studentId}/${courseId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    });

    if (response.ok) {
      closeModal();
      await fetchServerData();
    } else {
      const err = await response.json();
      alert(err.error || 'Operation failed');
    }
  }
}

async function deleteStudent(studentId) {
  if (!confirm("Are you sure you want to delete this student?")) return;

  const response = await fetch(`http://localhost:3000/api/students/${studentId}`, {
    method: 'DELETE'
  });

  if (response.ok) {
    await fetchServerData();
  } else {
    alert('Failed to delete student.');
  }
}

async function deleteTeacher(teacherId) {
  if (!confirm("Are you sure you want to delete this teacher?")) return;

  const response = await fetch(`http://localhost:3000/api/teachers/${teacherId}`, {
    method: 'DELETE'
  });

  if (response.ok) {
    await fetchServerData();
  } else {
    alert('Failed to delete teacher.');
  }
}

async function deleteClass(sectionCode) {
  if (!confirm("Are you sure you want to delete this class section?")) return;

  const response = await fetch(`http://localhost:3000/api/classes/${sectionCode}`, {
    method: 'DELETE'
  });

  if (response.ok) {
    await fetchServerData();
  } else {
    alert('Failed to delete class section.');
  }
}
function openClassModal(sectionCode) {
  const db = safeGetDB();
  const classObj = (db.classes || []).find(c => c.section_code === sectionCode);
  const studentsInClass = (db.students || []).filter(s => s.class_code === sectionCode);

  const titleElem = document.getElementById('cd-khmer-title');
  const subElem = document.getElementById('cd-teacher-sub');
  if (titleElem) titleElem.textContent = `បញ្ជីឈ្មោះនិស្សិតថ្នាក់ - ${sectionCode}`;
  if (subElem) {
    subElem.textContent = classObj ? `បន្ទប់: ${classObj.classroom} (${classObj.shift}) | College: ${classObj.college || '-'}` : '';
  }

  const listTbody = document.getElementById('cd-student-list');
  if (listTbody) {
    if (studentsInClass.length === 0) {
      listTbody.innerHTML = `<tr><td colspan="6" class="text-center py-4">គ្មានទិន្នន័យនិស្សិតក្នុងថ្នាក់នេះទេ</td></tr>`;
    } else {
      listTbody.innerHTML = studentsInClass.map((s, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${s.id}</strong></td>
          <td>${s.khmer_name || '-'}</td>
          <td>${s.first_name || ''} ${s.last_name || ''}</td>
          <td>${s.gender || '-'}</td>
          <td>${s.email || '-'}</td>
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
  fetchServerData();
});