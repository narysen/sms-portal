const express = require('express');
const cors = require('cors');
const db = require('./db'); 

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


//  Get Metadata 
app.get('/api/metadata', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM metadata LIMIT 1');
    res.json(rows[0] || {});
  } catch (error) {
    console.error('Error fetching metadata:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Get All Students
app.get('/api/students', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM students');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Internal Server Error' });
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
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching student details:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Get Student Grades & Enrolled Courses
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
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Get All Teachers
app.get('/api/teachers', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM teachers');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching teachers:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Get All Classes (with assigned teacher info)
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
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Get All Courses Catalog
app.get('/api/courses', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT courses.*, teachers.first_name AS instructor_first, teachers.last_name AS instructor_last 
      FROM courses 
      LEFT JOIN teachers ON courses.instructor_id = teachers.id
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Student Login API Endpoint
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

    // Success response payload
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
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Admin Login API Endpoint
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

    // Success response payload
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
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

//  Teacher Login API Endpoint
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

    // Success response payload
    res.json({
      success: true,
      message: 'Teacher login successful',
      user: {
        id: teacher.id,
        name: `${teacher.first_name} ${teacher.last_name}`,
        khmerName: teacher.khmer_name,
        role: 'Lecturer',
        office: teacher.office
      }
    });
  } catch (error) {
    console.error('Teacher login error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SMS Backend Server running on http://localhost:${PORT}`);
});