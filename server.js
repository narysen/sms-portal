// ==========================================
// FULL INTEGRATED BACKEND SERVER (server.js)
// ==========================================

const express = require('express');
const cors = require('cors');
const db = require('./db'); 

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Global Request Logger to catch and debug Internal Server Errors instantly in console
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  if (Object.keys(req.body || {}).length > 0) {
    console.log('Request Body:', req.body);
  }
  next();
});

// Helper function to calculate GPA engine values
async function updateStudentGPA(studentId) {
  try {
    const [grades] = await db.query(`
      SELECT grades.score, courses.credit 
      FROM grades 
      JOIN courses ON grades.course_id = courses.course_id 
      WHERE grades.student_id = ?
    `, [studentId]);

    let totalCredits = 0;
    let totalPoints = 0;

    grades.forEach(g => {
      const score = Number(g.score) || 0;
      const credit = Number(g.credit) || 0;
      
      let gpaPoint = 0.0;
      if (score >= 85) gpaPoint = 4.0;
      else if (score >= 80) gpaPoint = 3.5;
      else if (score >= 70) gpaPoint = 3.0;
      else if (score >= 65) gpaPoint = 2.5;
      else if (score >= 50) gpaPoint = 2.0;
      else if (score >= 45) gpaPoint = 1.5;
      else if (score >= 40) gpaPoint = 1.0;
      else gpaPoint = 0.0;

      totalCredits += credit;
      totalPoints += (gpaPoint * credit);
    });

    let cumulativeGpa = totalCredits > 0 ? (totalPoints / totalCredits) : 0.0;
    
    let grade = 'F';
    if (cumulativeGpa >= 3.6) grade = 'A';
    else if (cumulativeGpa >= 3.2) grade = 'B+';
    else if (cumulativeGpa >= 2.8) grade = 'B';
    else if (cumulativeGpa >= 2.4) grade = 'C+';
    else if (cumulativeGpa >= 2.0) grade = 'C';
    else if (cumulativeGpa >= 1.5) grade = 'D';
    else if (cumulativeGpa >= 1.0) grade = 'E';
    else grade = cumulativeGpa === 0 && totalCredits === 0 ? 'N/A' : 'F';

    await db.query(`
      UPDATE students 
      SET total_credits = ?, cumulative_gpa = ?, grade = ? 
      WHERE id = ?
    `, [totalCredits, cumulativeGpa.toFixed(2), grade, studentId]);

  } catch (error) {
    console.error(`Error updating GPA for student ${studentId}:`, error);
  }
}

// Get Metadata 
app.get('/api/metadata', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM metadata LIMIT 1');
    res.json(rows[0] || {});
  } catch (error) {
    console.error('Error fetching metadata:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Get All Students
app.get('/api/students', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM students');
    const formattedRows = rows.map(s => ({
      ...s,
      dob: s.dob ? new Date(s.dob).toISOString().split('T')[0] : '',
      enrolled_date: s.enrolled_date ? new Date(s.enrolled_date).toISOString().split('T')[0] : ''
    }));
    res.json(formattedRows);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Get Single Student by ID (including class details)
app.get('/api/students/:id', async (req, res) => {
  try {
    const studentId = req.params.id;
    const [rows] = await db.query(`
      SELECT students.*, classes.department AS class_department, classes.year, classes.semester, classes.classroom, classes.shift 
      FROM students 
      LEFT JOIN classes ON students.class_code = classes.section_code 
      WHERE students.id = ?
    `, [studentId]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const student = rows[0];
    if (student.dob) student.dob = new Date(student.dob).toISOString().split('T')[0];
    if (student.enrolled_date) student.enrolled_date = new Date(student.enrolled_date).toISOString().split('T')[0];

    res.json(student);
  } catch (error) {
    console.error('Error fetching student details:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Get Student Grades & Enrolled Courses
app.get('/api/students/:id/grades', async (req, res) => {
  try {
    const studentId = req.params.id;
    const [rows] = await db.query(`
      SELECT grades.*, courses.course_name, courses.credit, courses.lecture_hours, courses.lab_hours, courses.year, courses.semester 
      FROM grades 
      JOIN courses ON grades.course_id = courses.course_id 
      WHERE grades.student_id = ?
    `, [studentId]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching student grades:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Get Grades by Section Code and Course Code (Fixed for Grade Submission View)
app.get('/api/grades', async (req, res) => {
  try {
    const { sectionCode, courseCode, classCode } = req.query;
    const targetSection = sectionCode || classCode;

    let query = `
      SELECT 
        grades.id,
        grades.student_id,
        grades.course_id,
        grades.score AS raw_score,
        grades.score,
        grades.status,
        students.first_name, 
        students.last_name, 
        students.khmer_name, 
        students.id AS student_id,
        students.class_code AS class
      FROM grades 
      RIGHT JOIN students ON grades.student_id = students.id
    `;

    let queryParams = [];
    let conditions = [];

    if (targetSection) {
      conditions.push('students.class_code = ?');
      queryParams.push(targetSection);
    }
    
    if (courseCode) {
      conditions.push('(grades.course_id = ? OR grades.course_id IS NULL)');
      queryParams.push(courseCode);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY students.id ASC';

    const [rows] = await db.query(query, queryParams);
    
    const formattedRows = rows.map(row => ({
      ...row,
      CLASS: row.class || targetSection || 'N/A',
      COURSEID: row.course_id || courseCode || 'N/A',
      RAWSCORE: row.score !== null ? row.score : 0,
      STATUS: row.status || 'recorded'
    }));

    res.json(formattedRows);
  } catch (error) {
    console.error('Error fetching grades:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Save or Update Grades Endpoint (POST) - Using only 'score' and Foreign Key Protection
app.post('/api/grades', async (req, res) => {
  try {
    let gradesArray = [];
    if (Array.isArray(req.body)) {
      gradesArray = req.body;
    } else if (req.body.grades && Array.isArray(req.body.grades)) {
      gradesArray = req.body.grades;
    } else {
      gradesArray = [req.body];
    }

    let affectedStudents = new Set();

    for (const g of gradesArray) {
      const student_id = g.student_id || g.studentId;
      const course_id = g.course_id || g.courseCode || req.body.courseCode;
      
      const score = g.score ?? g.total ?? g.totalScore ?? 0;
      const status = g.status || 'recorded';

      if (!student_id || !course_id) continue;

      const [courseExists] = await db.query('SELECT course_id FROM courses WHERE course_id = ?', [course_id]);
      if (courseExists.length === 0) {
        return res.status(400).json({ error: `Course ID '${course_id}' does not exist in the courses table.` });
      }

      const [existing] = await db.query(
        'SELECT * FROM grades WHERE student_id = ? AND course_id = ?',
        [student_id, course_id]
      );

      if (existing.length > 0) {
        await db.query(
          `UPDATE grades SET score = ?, status = ? 
           WHERE student_id = ? AND course_id = ?`,
          [score, status, student_id, course_id]
        );
      } else {
        await db.query(
          `INSERT INTO grades (student_id, course_id, score, status) 
           VALUES (?, ?, ?, ?)`,
          [student_id, course_id, score, status]
        );
      }

      affectedStudents.add(student_id);
    }

    for (const sId of affectedStudents) {
      await updateStudentGPA(sId);
    }

    res.json({ success: true, message: 'Grades saved successfully and GPA recalculated' });
  } catch (error) {
    console.error('Error saving grades:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Add a New Student
app.post('/api/students', async (req, res) => {
  try {
    const {
      id,
      password,
      khmer_name,
      first_name,
      last_name,
      gender,
      dob,
      phone,
      pob,
      current_address,
      father_name,
      father_current_address,
      father_contact,
      mother_name,
      mother_current_address,
      mother_contact,
      class_code,
      status,
      enrolled_date,
      photo
    } = req.body;

    if (!id || !password || !first_name || !last_name) {
      return res.status(400).json({ error: 'Missing required fields: id, password, first_name, and last_name are mandatory.' });
    }

    const query = `
      INSERT INTO students (
        id, password, khmer_name, first_name, last_name, gender, dob, phone, pob, current_address, 
        father_name, father_current_address, father_contact, 
        mother_name, mother_current_address, mother_contact, 
        class_code, status, enrolled_date, photo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      id,
      password,
      khmer_name || null,
      first_name,
      last_name,
      gender || null,
      dob || null,
      phone || null,
      pob || null,
      current_address || null,
      father_name || null,
      father_current_address || null,
      father_contact || null,
      mother_name || null,
      mother_current_address || null,
      mother_contact || null,
      class_code || null,
      status || 'Active',
      enrolled_date || null,
      photo || null
    ];

    await db.query(query, values);
    await updateStudentGPA(id);

    res.status(201).json({
      success: true,
      message: 'Student added successfully',
      studentId: id
    });

  } catch (error) {
    console.error('Error adding student:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Student ID already exists in the database.' });
    }
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Update Student
app.put('/api/students/:id', async (req, res) => {
  try {
    const studentId = req.params.id;
    const {
      khmer_name, first_name, last_name, gender, dob, phone, pob, 
      current_address, father_name, father_current_address, father_contact, 
      mother_name, mother_current_address, mother_contact, class_code, status
    } = req.body;

    const query = `
      UPDATE students SET 
        khmer_name = ?, first_name = ?, last_name = ?, gender = ?, dob = ?, 
        phone = ?, pob = ?, current_address = ?, father_name = ?, 
        father_current_address = ?, father_contact = ?, mother_name = ?, 
        mother_current_address = ?, mother_contact = ?, class_code = ?, status = ?
      WHERE id = ?
    `;

    await db.query(query, [
      khmer_name || null, first_name, last_name, gender || null, dob || null, 
      phone || null, pob || null, current_address || null, father_name || null, 
      father_current_address || null, father_contact || null, mother_name || null, 
      mother_current_address || null, mother_contact || null, class_code || null, 
      status || 'Active', studentId
    ]);

    await updateStudentGPA(studentId);

    res.json({ success: true, message: 'Student updated successfully' });
  } catch (error) {
    console.error('Error updating student:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Delete Student
app.delete('/api/students/:id', async (req, res) => {
  try {
    const studentId = req.params.id;
    await db.query('DELETE FROM students WHERE id = ?', [studentId]);
    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (error) {
    console.error('Error deleting student:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});


// ==========================================
// TEACHER CRUD ENDPOINTS (Supports UI & DB mapping)
// ==========================================

// Get All Teachers
app.get('/api/teachers', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM teachers');
    const formattedRows = rows.map(t => ({
      ...t,
      dob: t.dob ? new Date(t.dob).toISOString().split('T')[0] : ''
    }));
    res.json(formattedRows);
  } catch (error) {
    console.error('Error fetching teachers:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Add a New Teacher (Supports roleOfCourse/role_of_course mapping without missing column errors)
app.post('/api/teachers', async (req, res) => {
  try {
    const { 
      id, password, first_name, last_name, khmer_name, 
      gender, dob, pob, phone, office, email, department, 
      roleOfCourse, role_of_course, 
      current_address, photo 
    } = req.body;

    if (!id || !password || !first_name || !last_name) {
      return res.status(400).json({ error: 'Missing required fields: id, password, first_name, and last_name are mandatory.' });
    }

    const finalRoleOfCourse = role_of_course || roleOfCourse || null;

    const query = `
      INSERT INTO teachers (id, password, first_name, last_name, khmer_name, gender, dob, pob, phone, office, email, department, role_of_course, current_address, photo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.query(query, [
      id, 
      password, 
      first_name, 
      last_name, 
      khmer_name || null, 
      gender || null, 
      dob || null, 
      pob || null, 
      phone || null, 
      office || null, 
      email || null, 
      department || null, 
      finalRoleOfCourse, 
      current_address || null, 
      photo || ''
    ]);

    res.status(201).json({ success: true, message: 'Teacher added successfully' });
  } catch (error) {
    console.error('Error adding teacher:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Teacher ID already exists in the database.' });
    }
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Update Teacher (Supports roleOfCourse/role_of_course mapping without missing column errors)
app.put('/api/teachers/:id', async (req, res) => {
  try {
    const teacherId = req.params.id;
    const { 
      password, first_name, last_name, khmer_name, 
      gender, dob, pob, phone, office, email, department, 
      roleOfCourse, role_of_course, 
      current_address, photo 
    } = req.body;

    const finalRoleOfCourse = role_of_course || roleOfCourse || null;

    const query = `
      UPDATE teachers 
      SET password = ?, first_name = ?, last_name = ?, khmer_name = ?, gender = ?, dob = ?, pob = ?, phone = ?, office = ?, email = ?, department = ?, role_of_course = ?, current_address = ?, photo = ?
      WHERE id = ?
    `;

    await db.query(query, [
      password, 
      first_name, 
      last_name, 
      khmer_name || null, 
      gender || null, 
      dob || null, 
      pob || null, 
      phone || null, 
      office || null, 
      email || null, 
      department || null, 
      finalRoleOfCourse, 
      current_address || null, 
      photo || '', 
      teacherId
    ]);

    res.json({ success: true, message: 'Teacher updated successfully' });
  } catch (error) {
    console.error('Error updating teacher:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Delete Teacher
app.delete('/api/teachers/:id', async (req, res) => {
  try {
    const teacherId = req.params.id;
    await db.query('DELETE FROM teachers WHERE id = ?', [teacherId]);
    res.json({ success: true, message: 'Teacher deleted successfully' });
  } catch (error) {
    console.error('Error deleting teacher:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});


// ==========================================
// CLASSES CRUD ENDPOINTS
// ==========================================

// Get All Classes
app.get('/api/classes', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT classes.*, teachers.first_name AS teacher_first, teachers.last_name AS teacher_last, teachers.khmer_name AS teacher_khmer 
      FROM classes 
      LEFT JOIN teachers ON classes.teacher_id = teachers.id
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching classes:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Add New Class Section
app.post('/api/classes', async (req, res) => {
  try {
    const { section_code, department, classroom, year, semester, shift, teacher_id } = req.body;

    if (!section_code || !department) {
      return res.status(400).json({ error: 'Section code and department are required fields.' });
    }

    const query = `
      INSERT INTO classes (section_code, department, classroom, year, semester, shift, teacher_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    await db.query(query, [
      section_code,
      department,
      classroom || null,
      year || 1,
      semester || 1,
      shift || 'Morning',
      teacher_id || null
    ]);

    res.status(201).json({ success: true, message: 'Class section added successfully' });
  } catch (error) {
    console.error('Error adding class section:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Section code already exists in the database.' });
    }
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Update Class Section
app.put('/api/classes/:id', async (req, res) => {
  try {
    const sectionCode = req.params.id;
    const { department, classroom, year, semester, shift, teacher_id } = req.body;

    const query = `
      UPDATE classes 
      SET department = ?, classroom = ?, year = ?, semester = ?, shift = ?, teacher_id = ?
      WHERE section_code = ?
    `;

    const [result] = await db.query(query, [
      department,
      classroom || null,
      year || 1,
      semester || 1,
      shift || 'Morning',
      teacher_id || null,
      sectionCode
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Class section not found' });
    }

    res.json({ success: true, message: 'Class section updated successfully' });
  } catch (error) {
    console.error('Error updating class section:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Delete Class Section
app.delete('/api/classes/:id', async (req, res) => {
  try {
    const sectionCode = req.params.id;
    const [result] = await db.query('DELETE FROM classes WHERE section_code = ?', [sectionCode]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Class section not found' });
    }

    res.json({ success: true, message: 'Class section deleted successfully' });
  } catch (error) {
    console.error('Error deleting class section:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});


// ==========================================
// COURSES ENDPOINTS
// ==========================================

// Get All Courses Catalog (Includes teacher's role_of_course as teacher_role)
app.get('/api/courses', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        courses.*, 
        teachers.role_of_course AS teacher_role, 
        teachers.first_name AS instructor_first, 
        teachers.last_name AS instructor_last 
      FROM courses 
      LEFT JOIN teachers ON courses.instructor_id = teachers.id
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Add New Course
app.post('/api/courses', async (req, res) => {
  try {
    const {
      course_id,
      course_name,
      credit,
      lecture_hours,
      lab_hours,
      instructor_id,
      role_of_course,
      roleOfCourse,
      year,
      semester
    } = req.body;

    if (!course_id || !course_name) {
      return res.status(400).json({ error: 'Course ID and Course Name are required.' });
    }

    const finalRole = role_of_course || roleOfCourse || null;

    const query = `
      INSERT INTO courses (course_id, course_name, credit, lecture_hours, lab_hours, instructor_id, role_of_course, year, semester)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.query(query, [
      course_id,
      course_name,
      credit || 0,
      lecture_hours || 0,
      lab_hours || 0,
      instructor_id || null,
      finalRole,
      year || 1,
      semester || 1
    ]);

    res.status(201).json({ success: true, message: 'Course added successfully' });
  } catch (error) {
    console.error('Error adding course:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Course ID already exists.' });
    }
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Update Course
app.put('/api/courses/:id', async (req, res) => {
  try {
    const courseId = req.params.id;
    const {
      course_id,
      course_name,
      credit,
      lecture_hours,
      lab_hours,
      instructor_id,
      role_of_course,
      roleOfCourse,
      year,
      semester
    } = req.body;

    const finalRole = role_of_course || roleOfCourse || null;

    const query = `
      UPDATE courses SET 
        course_id = ?, course_name = ?, credit = ?, 
        lecture_hours = ?, lab_hours = ?, instructor_id = ?, 
        role_of_course = ?, year = ?, semester = ?
      WHERE course_id = ?
    `;

    const [result] = await db.query(query, [
      course_id,
      course_name,
      credit || 0,
      lecture_hours || 0,
      lab_hours || 0,
      instructor_id || null,
      finalRole,
      year || 1,
      semester || 1,
      courseId
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    res.json({ success: true, message: 'Course updated successfully' });
  } catch (error) {
    console.error('Error updating course:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Delete Course
app.delete('/api/courses/:id', async (req, res) => {
  try {
    const courseId = req.params.id;
    const [result] = await db.query('DELETE FROM courses WHERE course_id = ?', [courseId]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    res.json({ success: true, message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Error deleting course:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});


// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// Student Login API Endpoint
app.post('/api/auth/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    
    if (!id || !password) {
      return res.status(400).json({ error: 'Student ID and password are required' });
    }
    const [rows] = await db.query('SELECT * FROM students WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Student ID not registered in the system database.' });
    }

    const student = rows[0];

    if (student.password !== password) {
      return res.status(401).json({ error: 'Incorrect password. Please verify your credentials.' });
    }

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: student.id,
        name: `${student.first_name} ${student.last_name}`,
        khmerName: student.khmer_name,
        role: 'Student',
        classCode: student.class_code
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Admin Login API Endpoint
app.post('/api/auth/admin/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    
    if (!id || !password) {
      return res.status(400).json({ error: 'Admin ID and password are required' });
    }
    const [rows] = await db.query('SELECT * FROM admins WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Admin ID not found in the system database.' });
    }

    const admin = rows[0];

    if (admin.password !== password) {
      return res.status(401).json({ error: 'Incorrect password. Please verify your credentials.' });
    }

    res.json({
      success: true,
      message: 'Admin login successful',
      user: {
        id: admin.id,
        name: `${admin.first_name} ${admin.last_name}`,
        email: admin.email,
        role: admin.role,
        status: admin.status
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Teacher Login API Endpoint
app.post('/api/auth/teacher/login', async (req, res) => {
  try {
    const { id, password } = req.body;
    
    if (!id || !password) {
      return res.status(400).json({ error: 'Teacher ID and password are required' });
    }
    const [rows] = await db.query('SELECT * FROM teachers WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Teacher ID not found in the system database.' });
    }

    const teacher = rows[0];

    if (teacher.password !== password) {
      return res.status(401).json({ error: 'Incorrect password. Please verify your credentials.' });
    }

    res.json({
      success: true,
      message: 'Teacher login successful',
      user: {
        id: teacher.id,
        name: `${teacher.first_name} ${teacher.last_name}`,
        khmerName: teacher.khmer_name,
        role: 'Lecturer',
        office: teacher.office,
        gender: teacher.gender,
        roleOfCourse: teacher.role_of_course // <--- Added to pass role data to the frontend session
      }
    });
  } catch (error) {
    console.error('Teacher login error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SMS Backend Server running on http://localhost:${PORT}`);
});