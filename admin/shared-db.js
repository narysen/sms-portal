
(function() {
  if (typeof window.DB_NAME !== 'undefined') return;

  const DB_NAME = 'sms';
  window.DB_NAME = DB_NAME;
  const API_BASE_URL = 'http://localhost:3000/api';

  // Fallback default static data
  const defaultDB = {
    metadata: {
      institution: "Royal University of Phnom Penh",
      faculty: "Faculty of Engineering",
      department: "Information Technology Engineering (ITE)",
      systemVersion: "2.5.0",
      lastUpdated: new Date().toISOString()
    },
    teachers: [
      { 
        id: "T-101", 
        password: "password123", 
        khmerName: "កែវ សំនៀង", 
        firstName: "Samnang", 
        lastName: "Keo", 
        gender: "Male", 
        dob: "1985-08-12",
        phone: "+855 12 345 678", 
        pob: "Battambang",
        currentAddress: "Toul Kork, Phnom Penh",
        roleOfCourse: "Web Development", 
        office: "Room 302, STEM Building",
        photo: "" 
      },
      { 
        id: "T-102", 
        password: "password123", 
        khmerName: "ចាន់ សុខា", 
        firstName: "Sokha", 
        lastName: "Chan", 
        gender: "Female", 
        dob: "1988-05-20",
        phone: "+855 11 888 999", 
        pob: "Siem Reap",
        currentAddress: "Sen Sok, Phnom Penh",
        roleOfCourse: "Database & Algorithm", 
        office: "Room 304, STEM Building",
        photo: "" 
      }
    ],
    classes: [
      { sectionCode: "ITE-Y1S1-A", college: "វិស្វកម្ម", department: "Information Technology Engineering", year: 1, semester: 1, classroom: "Lab 2, STEM Bldg", shift: "Morning", maxStudents: 40, teacherId: "T-101" }
    ],
    students: [
      { 
        id: "ID098711", 
        password: "password123", 
        khmerName: "សេន ណារី", 
        firstName: "SEN", 
        lastName: "NARY", 
        gender: "ស្រី", 
        dob: "2007-10-06", 
        phone: "+855 92 111 222", 
        pob: "Kampong Thom", 
        currentAddress: "Ou Baek K'am, Phnom Penh", 
        parentName: "Sen Visal", 
        parentPhone: "+855 12 999 888", 
        classCode: "ITE-Y2S2-A", 
        status: "Active", 
        enrolledDate: "2024-11-01",
        photo: "" 
      }
    ],
    courses: {
      year1SemesterI: [
        { courseId: "MATH-101", courseName: "Mathematics I", credit: 3.0, lectureHours: 3, labHours: 0, instructorId: "" }
      ]
    },
    grades: []
  };

  // Check if Node.js server is available
  async function checkServerOnline() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const res = await fetch(`${API_BASE_URL}/metadata`, { signal: controller.signal });
      clearTimeout(timeoutId);
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  // Synchronous local storage getter
  window.getDB = function() {
    try {
      const data = localStorage.getItem(DB_NAME);
      if (!data) {
        window.saveDB(defaultDB);
        return defaultDB;
      }
      return JSON.parse(data);
    } catch (error) {
      console.error("Database read error", error);
      return defaultDB;
    }
  };

  // Dynamic Async Fetcher for MySQL Backend
  window.getDBAsync = async function() {
    if (await checkServerOnline()) {
      try {
        const [metadataRes, studentsRes, teachersRes, classesRes, coursesRes] = await Promise.all([
          fetch(`${API_BASE_URL}/metadata`).then(r => r.json()),
          fetch(`${API_BASE_URL}/students`).then(r => r.json()),
          fetch(`${API_BASE_URL}/teachers`).then(r => r.json()),
          fetch(`${API_BASE_URL}/classes`).then(r => r.json()),
          fetch(`${API_BASE_URL}/courses`).then(r => r.json())
        ]);

        return {
          metadata: metadataRes,
          students: studentsRes,
          teachers: teachersRes,
          classes: classesRes,
          courses: { year1SemesterI: coursesRes },
          grades: []
        };
      } catch (err) {
        console.warn("Failed fetching from MySQL backend, falling back to localStorage", err);
      }
    }
    return window.getDB();
  };

  window.getAllCoursesFlat = function(db) {
    if (!db || !db.courses) return [];
    let flatList = [];
    Object.keys(db.courses).forEach(semesterKey => {
      if (Array.isArray(db.courses[semesterKey])) {
        flatList = flatList.concat(db.courses[semesterKey]);
      }
    });
    return flatList;
  };

  window.saveDB = function(data) {
    try {
      data.metadata.lastUpdated = new Date().toISOString();
      localStorage.setItem(DB_NAME, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error("Database save error", error);
      return false;
    }
  };
})();