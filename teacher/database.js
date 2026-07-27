

const API_BASE_URL = 'http://localhost:3000/api';

// Core Database Access Methods (Local Fallback)
window.getDB = function() {
  const data = localStorage.getItem("sms");
  if (!data) {
    const INITIAL_DB = {
      teachers: [
        {
          id: "T-101",
          password: "password123",
          khmerName: "កែវ សំនៀង",
          firstName: "Samnang",
          lastName: "Keo",
          gender: "Male",
          phone: "+855 12 345 678",
          roleOfCourse: "Web Development",
          courseId: "ITE-201",
          courseName: "Web Development",
          classSection: "ITE-Y2S2-A",
          building: "STEM Building",
          roomNumber: "Room 304",
          year: 2,
          semester: 2
        }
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
      classes: [
        {
          sectionCode: "ITE-Y2S2-A",
          department: "Information Technology Engineering",
          year: 2,
          semester: 2,
          classroom: "Lab 4, STEM Bldg",
          shift: "Morning",
          teacherId: "T-101"
        }
      ],
      courses: {
        year2SemesterII: [
          {
            courseId: "ITE-201",
            courseName: "Web Development",
            credit: 3.0,
            lectureHours: 1.5,
            labHours: 2,
            instructorId: "T-101",
            year: 2,
            semester: 2
          }
        ]
      },
      grades: []
    };
    localStorage.setItem("sms", JSON.stringify(INITIAL_DB));
    return INITIAL_DB;
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    return { teachers: [], students: [], classes: [], courses: {}, grades: [] };
  }
};

window.saveDB = function(dbData) {
  localStorage.setItem("sms", JSON.stringify(dbData));
};

// Helper to flatten courses from segmented admin structure
window.getAllCoursesFlat = function(db) {
  const coursesObj = db.courses || {};
  let flat = [];
  Object.keys(coursesObj).forEach(key => {
    if (Array.isArray(coursesObj[key])) {
      flat = flat.concat(coursesObj[key]);
    }
  });
  return flat;
};


window.getTeacherDetailedScheduleAsync = async function(teacherId) {
  try {
    const [teachersRes, classesRes, coursesRes] = await Promise.all([
      fetch(`${API_BASE_URL}/teachers`).then(r => r.json()),
      fetch(`${API_BASE_URL}/classes`).then(r => r.json()),
      fetch(`${API_BASE_URL}/courses`).then(r => r.json())
    ]);

    const teacher = (teachersRes || []).find(t => t.id === teacherId);
    if (!teacher) return null;

    // Map MySQL column names to match frontend expectations
    const formattedTeacher = {
      ...teacher,
      firstName: teacher.first_name,
      lastName: teacher.last_name,
      khmerName: teacher.khmer_name
    };

    const assignedClasses = (classesRes || []).filter(c => c.teacher_id === teacherId);
    
    const teachingAssignments = assignedClasses.map(c => {
      const sectionCourses = (coursesRes || []).filter(crs => 
        crs.year === c.year && 
        crs.semester === c.semester && 
        crs.instructor_id === teacherId
      );
      
      return {
        sectionCode: c.section_code,
        year: c.year,
        semester: c.semester,
        room: c.classroom || "Lab 4",
        building: "STEM Building",
        shift: c.shift || "Morning",
        courses: sectionCourses.length > 0 
          ? sectionCourses.map(sc => ({ code: sc.course_id, name: sc.course_name }))
          : [{ code: "ITE-201", name: "Assigned Discipline" }]
      };
    });

    if (teachingAssignments.length === 0) {
      teachingAssignments.push({
        sectionCode: "ITE-Y2S2-A",
        year: 2,
        semester: 2,
        room: "Room 304",
        building: "STEM Building",
        shift: "Morning",
        courses: [{ code: "ITE-201", name: "Web Development" }]
      });
    }

    return {
      ...formattedTeacher,
      teachingAssignments
    };

  } catch (err) {
    console.warn("Backend API unreachable, falling back to local database.js logic:", err);
    return window.getTeacherDetailedSchedule(teacherId);
  }
};

// Original synchronous fallback method
window.getTeacherDetailedSchedule = function(teacherId) {
  const db = window.getDB();
  const teacher = (db.teachers || []).find(t => t.id === teacherId);
  if (!teacher) return null;

  const assignedClasses = (db.classes || []).filter(c => c.teacherId === teacherId);
  const allCourses = window.getAllCoursesFlat(db);

  const teachingAssignments = assignedClasses.map(c => {
    const sectionCourses = allCourses.filter(crs => 
      crs.year === c.year && 
      crs.semester === c.semester && 
      (crs.instructorId === teacherId || c.instructorId === teacher.id)
    );
    
    return {
      sectionCode: c.sectionCode,
      year: c.year,
      semester: c.semester,
      room: c.classroom || "Lab 4",
      building: "STEM Building",
      shift: c.shift || "Morning",
      courses: sectionCourses.length > 0 
        ? sectionCourses.map(sc => ({ code: sc.courseId, name: sc.courseName }))
        : [{ code: teacher.courseId || "ITE-201", name: teacher.courseName || teacher.roleOfCourse || "Assigned Discipline" }]
    };
  });

  if (teachingAssignments.length === 0) {
    teachingAssignments.push({
      sectionCode: teacher.classSection || "ITE-Y2S2-A",
      year: teacher.year || 2,
      semester: teacher.semester || 2,
      room: teacher.roomNumber || "Room 304",
      building: teacher.building || "STEM Building",
      shift: "Morning",
      courses: [{ code: teacher.courseId || "ITE-201", name: teacher.courseName || teacher.roleOfCourse || "Web Development" }]
    });
  }

  return {
    ...teacher,
    teachingAssignments
  };
};