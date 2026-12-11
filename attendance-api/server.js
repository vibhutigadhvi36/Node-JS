
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Faculty = require("./models/Faculty");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const auth = require("./middleware/auth");
const Attendance = require("./models/Attendance");

dotenv.config();

const app = express();

app.use(express.json());

mongoose.connect(process.env.MONGOOSE_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully");

        app.listen(process.env.PORT, () => {
            console.log(`Server running on port ${process.env.PORT}`);
        });
    })
    .catch((err) => {
        console.log(err);
    });

app.get("/", (req, res) => {
    res.send("Employee Attendance API is running");
});


app.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                message: "Enter all fields and minimum 8 character password"
            });
        }

        const existingFaculty = await Faculty.findOne({ email });

        if (existingFaculty) {
            return res.status(400).json({
                message: "Faculty already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const faculty = await Faculty.create({
            name,
            email,
            password: hashedPassword
        });

        res.status(201).json({
            message: "Faculty registered successfully",
            faculty: {
                id: faculty._id,
                name: faculty.name,
                email: faculty.email
            }
        });

    } catch (err) {
        res.status(500).json({
            message: "Registration failed"
        });
    }
});


app.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const faculty = await Faculty.findOne({ email }).select("+password");

        if (!faculty) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(password, faculty.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { id: faculty._id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "Login successful",
            token: token
        });

    } catch (err) {
        res.status(500).json({
            message: "Login failed"
        });
    }
});


const getToday = () => {
    return new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata"
    });
};

app.post("/attendance/mark", auth, async (req, res) => {
    try {
        const { status = "Present" } = req.body;
        const faculty = req.faculty.id;
        const date = getToday();

        if (!["Present", "Absent"].includes(status)) {
            return res.status(400).json({
                message: "Invalid attendance status"
            });
        }

        const existingAttendance = await Attendance.findOne({
            faculty,
            date
        });

        if (existingAttendance) {
            return res.status(409).json({
                message: "Attendance already marked today"
            });
        }

        const attendance = await Attendance.create({
            faculty,
            date,
            status
        });

        res.status(201).json({
            message: "Attendance marked successfully",
            attendance
        });

    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "Attendance already marked today"
            });
        }

        res.status(500).json({
            message: "Failed to mark attendance"
        });
    }
});


app.get("/attendance/today", auth, async (req, res) => {
    try {
        const faculty = req.faculty.id;
        const date = getToday();

        const attendance = await Attendance.findOne({
            faculty,
            date
        }).populate("faculty", "name email");

        if (!attendance) {
            return res.status(404).json({
                message: "Attendance not marked today"
            });
        }

        res.status(200).json({
            message: "Today's attendance",
            attendance
        });

    } catch (err) {
        res.status(500).json({
            message: "Failed to get attendance"
        });
    }
});
