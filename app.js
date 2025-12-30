require('dotenv').config();
const express = require('express');
const path = require('path');
const pool = require('./config/db'); 
const nodemailer = require('nodemailer');
// console.log("Checking Email Config:", process.env.EMAIL_USER);

// Create the mailman (transporter)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, // Must match the name in .env
        pass: process.env.EMAIL_PASS  // Must match the name in .env
    }
});
// const transporter = nodemailer.createTransport({
//     service: 'gmail',
//     auth: {
//         user: 'yusufshehuahmad123@gmail.com', // Type it directly here
//         pass: 'jvleasxtkmopqfxy'        // Type it directly here
//     }
// });
const app = express();
// 1. Safety Middleware: This runs before every single route
app.use((req, res, next) => {
    // This makes 'page_name' available to ALL EJS files automatically
    // If a specific route doesn't provide it, it just stays an empty string instead of crashing
    res.locals.page_name = ''; 
    next();
});

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true })); 

// At the top of app.js, under your middleware/imports
app.use((req, res, next) => {
    res.locals.page_name = ''; // Safety default: prevents "page_name is not defined" errors
    next();
});
// Simple Security Guard function
const checkAdmin = (req, res, next) => {
    // For now, we'll use a simple query parameter check
    // In the future, we will use 'Sessions' or 'Cookies'
    const secret = req.query.pass; 
    
    if (secret === 'uranium123') {
        next(); // Authorization successful! Move to the next function.
    } else {
        res.status(403).send("<h1>Access Denied</h1><p>You are not authorized to view this page.</p>");
    }
};

// --- ROUTES ---

app.get('/', (req, res) => {
    res.render('index', { page_name: 'home' });
});

app.get('/about', (req, res) => {
    res.render('about', { page_name: 'about' });
});

app.get('/services', (req, res) => {
    res.render('services', { page_name: 'services' });
});

app.get('/team', (req, res) => {
    res.render('team', { page_name: 'team' });
});

app.get('/contact', (req, res) => {
    res.render('contact', { page_name: 'contact' });
});
// DELETE ROUTE
// We use :id as a variable to know which message to kill
app.post('/admin/delete/:id', checkAdmin, async (req, res) => {
    const messageId = req.params.id; // Grab the ID from the URL
    
    try {
        await pool.query('DELETE FROM contacts WHERE id = $1', [messageId]);
        console.log(`🗑️ Message ${messageId} deleted successfully.`);
        
        // After deleting, send the user back to the admin list
        res.redirect('/admin/messages?pass=uranium123'); 
    } catch (err) {
        console.error("Error deleting from DB:", err);
        res.status(500).send("Server Error: Could not delete message.");
    }
});

// Admin Route (Must pass the name too!)
app.get('/admin/messages',checkAdmin, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM contacts ORDER BY created_at DESC');
        res.render('admin', { 
            messages: result.rows, 
            page_name: 'admin' 
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Database Error");
    }
});
// This route handles the form submission
app.post('/contact', async (req, res) => {
    const { name, email, message } = req.body;
    
    try {
        // 1. Save to Database (Existing code)
        await pool.query('INSERT INTO contacts (name, email, message) VALUES ($1, $2, $3)', [name, email, message]);

        // 2. Send Email Notification
        const mailOptions = {
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_USER,
    subject: `🚀 New Uranium Jet Inquiry: ${name}`,
    html: `
        <div style="font-family: Arial, sans-serif; border: 1px solid #ddd; padding: 20px; border-radius: 10px;">
            <h2 style="color: #ff6600;">New Business Inquiry</h2>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <hr>
            <p><strong>Message:</strong></p>
            <p style="background: #f9f9f9; padding: 15px; border-left: 4px solid #ff6600;">${message}</p>
        </div>
    `
};
// This goes to the CLIENT
const clientOptions = {
    from: process.env.EMAIL_USER,
    to: email, // This is the email address the client typed into the form
    subject: 'Thanks for contacting Uranium Jet!',
    text: `Hi ${name}, we have received your message and our team will contact you shortly.`
};

transporter.sendMail(clientOptions);

        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                console.log("Email error: ", error);
            } else {
                console.log("📧 Notification sent: " + info.response);
            }
        });

        res.render('success', { page_name: 'contact' });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Start the server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Uranium Jet Server is running on http://localhost:${PORT}`);
});