/**
 * Ship It 2026 - Express Backend API
 * Project 2: Backend API Development
 * 
 * This server provides RESTful API endpoints for event registrations,
 * newsletter subscriptions, and live community poll voting.
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = 5000;

// Enable CORS for cross-origin frontend requests (e.g. Live Server on a different port)
app.use(cors());

// Middleware to parse incoming JSON payloads
app.use(express.json());

// Helper function to get absolute paths for JSON files in the data directory
const getFilePath = (filename) => path.join(__dirname, 'data', filename);

/**
 * Helper function to read data asynchronously from a JSON file.
 * @param {string} filename - Name of the file inside /data
 * @returns {Promise<Array|Object>} Parsed JSON content
 */
async function readDataFile(filename) {
  const filePath = getFilePath(filename);
  const fileContent = await fs.readFile(filePath, 'utf8');
  return JSON.parse(fileContent);
}

/**
 * Helper function to write data asynchronously to a JSON file.
 * @param {string} filename - Name of the file inside /data
 * @param {Array|Object} data - Data to write
 */
async function writeDataFile(filename, data) {
  const filePath = getFilePath(filename);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * Helper utility to validate email addresses using standard regular expression.
 * @param {string} email 
 * @returns {boolean} True if email format is valid
 */
function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

// ==========================================
// API ROUTES
// ==========================================

/**
 * POST /api/register
 * Register an attendee for Ship It 2026.
 * Body: { name, email, ticket } (ticket must be 'community', 'builder', or 'team')
 */
app.post('/api/register', async (req, res, next) => {
  try {
    const { name, email, ticket } = req.body;

    // Validate Name: must exist and be at least 2 characters long
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: Name is required and must be at least 2 characters long.'
      });
    }

    // Validate Email: must match valid email format
    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: A valid email address is required.'
      });
    }

    // Validate Ticket: must be one of community, builder, or team
    const validTickets = ['community', 'builder', 'team'];
    if (!ticket || !validTickets.includes(ticket)) {
      return res.status(400).json({
        success: false,
        error: `Validation Error: Ticket must be one of: ${validTickets.join(', ')}.`
      });
    }

    // Read current registrations
    const registrations = await readDataFile('registrations.json');

    // Create new registration object with unique ID and timestamp
    const newRegistration = {
      id: `reg_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      ticket,
      registeredAt: new Date().toISOString()
    };

    // Append and save to registrations.json
    registrations.push(newRegistration);
    await writeDataFile('registrations.json', registrations);

    // Respond with 201 Created
    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      data: newRegistration
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/register
 * Fetch all event registrations.
 */
app.get('/api/register', async (req, res, next) => {
  try {
    const registrations = await readDataFile('registrations.json');
    return res.status(200).json({
      success: true,
      data: registrations
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/newsletter
 * Subscribe an email address to the event newsletter.
 * Body: { email }
 */
app.post('/api/newsletter', async (req, res, next) => {
  try {
    const { email } = req.body;

    // Validate Email format
    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: A valid email address is required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const subscribers = await readDataFile('newsletter.json');

    // Check for existing subscription to avoid duplicate entries
    const existingSubscriber = subscribers.find(
      (sub) => sub.email && sub.email.toLowerCase() === normalizedEmail
    );

    if (existingSubscriber) {
      return res.status(200).json({
        success: true,
        message: 'Already subscribed',
        data: existingSubscriber
      });
    }

    // Create new subscriber object
    const newSubscriber = {
      id: `sub_${Date.now()}`,
      email: normalizedEmail,
      subscribedAt: new Date().toISOString()
    };

    // Append and save to newsletter.json
    subscribers.push(newSubscriber);
    await writeDataFile('newsletter.json', subscribers);

    return res.status(201).json({
      success: true,
      message: 'Subscribed successfully!',
      data: newSubscriber
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/poll/results
 * Fetch current community poll options and vote counts.
 */
app.get('/api/poll/results', async (req, res, next) => {
  try {
    const pollOptions = await readDataFile('poll.json');
    return res.status(200).json({
      success: true,
      data: pollOptions
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/poll/vote
 * Cast a vote for a specific poll option.
 * Body: { optionId }
 */
app.post('/api/poll/vote', async (req, res, next) => {
  try {
    const { optionId } = req.body;

    if (!optionId || typeof optionId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Validation Error: optionId is required.'
      });
    }

    const pollOptions = await readDataFile('poll.json');
    const optionIndex = pollOptions.findIndex((opt) => opt.id === optionId);

    // If option ID does not exist in poll options, return 404 Not Found
    if (optionIndex === -1) {
      return res.status(404).json({
        success: false,
        error: `Poll option '${optionId}' not found.`
      });
    }

    // Increment vote count and save
    pollOptions[optionIndex].votes += 1;
    await writeDataFile('poll.json', pollOptions);

    return res.status(200).json({
      success: true,
      message: 'Vote recorded successfully!',
      data: pollOptions
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// ERROR HANDLING MIDDLEWARE
// ==========================================

// 404 Handler for undefined routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global Error Handler for unexpected server failures & invalid JSON parsing
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON payload sent in request body.'
    });
  }

  console.error('Internal Server Error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal Server Error'
  });
});

// Start the Express server on Port 5000
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});