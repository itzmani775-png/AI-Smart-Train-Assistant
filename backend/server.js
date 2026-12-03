const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const app = express();



app.use(
    cors({
        origin: true,
        credentials: true
    })
);

app.use(express.json());
app.set("trust proxy", 1);



app.use(
    session({
        secret:
            process.env.SESSION_SECRET ||
            "ai-smart-train-demo-secret",

        resave: false,

        saveUninitialized: false,

        cookie: {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            maxAge: 24 * 60 * 60 * 1000
        }
    })
);



const databasePath = path.join(
    __dirname,
    "../database/users.db"
);

fs.mkdirSync(path.dirname(databasePath), {
    recursive: true
});

const db = new Database(databasePath);

db.pragma("journal_mode = WAL");


db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        phone TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME
    )
`);

console.log("SQLite user database ready.");



db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        pnr TEXT NOT NULL UNIQUE,
        train_number TEXT,
        train_name TEXT,
        source TEXT,
        destination TEXT,
        journey_date TEXT,
        travel_class TEXT,
        passenger_name TEXT,
        passenger_age INTEGER,
        passenger_gender TEXT,
        passenger_mobile TEXT,
        fare REAL,
        status TEXT DEFAULT 'CONFIRMED - DEMO',
        booked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
`);

console.log("SQLite bookings database ready.");



db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS wallets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        balance REAL NOT NULL DEFAULT 5000,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
`);

console.log("SQLite demo wallets table ready.");


db.exec(`
    CREATE TABLE IF NOT EXISTS wallet_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        transaction_id TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL,
        transaction_type TEXT NOT NULL,
        amount REAL NOT NULL,
        balance_after REAL NOT NULL,
        payment_method TEXT,
        description TEXT,
        status TEXT DEFAULT 'SUCCESS - DEMO',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
`);

console.log("SQLite wallet transactions table ready.");


db.prepare(`
    INSERT OR IGNORE INTO wallets (
        user_id,
        balance
    )
    SELECT id, 5000
    FROM users
`).run();

console.log(
    "Demo wallets initialized for existing users."
);

const adminEmail = "admin@smarttrain.com";
const adminPassword = "Admin@123";

const existingAdmin =
    db.prepare(`
        SELECT id
        FROM admins
        WHERE email = ?
    `).get(adminEmail);


if (!existingAdmin) {

    const hashedAdminPassword =
        bcrypt.hashSync(
            adminPassword,
            10
        );

    db.prepare(`
        INSERT INTO admins
        (
            email,
            password
        )
        VALUES (?, ?)
    `).run(
        adminEmail,
        hashedAdminPassword
    );

    console.log(
        "Default admin account created."
    );
}



const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});


async function generateWithRetry(
    prompt,
    maxRetries = 3
) {

    for (
        let attempt = 1;
        attempt <= maxRetries;
        attempt++
    ) {

        try {

            console.log(
                `Sending request to Gemini... Attempt ${attempt}/${maxRetries}`
            );

            const response =
                await ai.models.generateContent({
                    model: "gemini-3.5-flash-lite",
                    contents: prompt
                });

            console.log(
                "Gemini response received successfully."
            );

            return response;

        } catch (error) {

            console.error(
                `Gemini attempt ${attempt} failed.`
            );

            console.error(
                "Gemini status:",
                error.status
            );

            if (
                error.status === 503 &&
                attempt < maxRetries
            ) {

                const delay =
                    Math.pow(2, attempt) * 1000;

                console.log(
                    `Retrying in ${delay / 1000} seconds...`
                );

                await new Promise(
                    resolve =>
                        setTimeout(
                            resolve,
                            delay
                        )
                );

            } else {

                throw error;

            }
        }
    }
}



const trainsPath = path.join(
    __dirname,
    "../data/trains.json"
);

let trains = [];

try {

    trains = JSON.parse(
        fs.readFileSync(
            trainsPath,
            "utf8"
        )
    );

    console.log(
        `Loaded ${trains.length} trains from trains.json`
    );

} catch (error) {

    console.error(
        "Error loading trains.json:",
        error
    );

}



app.get(
    "/",
    (req, res) => {

        res.send(
            "AI Smart Train Assistant Backend is running."
        );

    }
);



app.get(
    "/api/health",
    (req, res) => {

        res.json({

            status: "OK",

            message:
                "AI Smart Train Assistant backend is working.",

            trainsLoaded:
                trains.length

        });

    }
);
app.get("/api/trains", (req, res) => {
    res.json(trains);
});


app.post(
    "/api/register",
    async (req, res) => {

        try {

            const {
                name,
                email,
                password,
                phone
            } = req.body;


            if (
                !name ||
                !email ||
                !password
            ) {

                return res.status(400).json({

                    error:
                        "Name, email and password are required."

                });

            }


            const cleanName =
                String(name).trim();

            const cleanEmail =
                String(email)
                    .trim()
                    .toLowerCase();


            if (
                cleanName.length < 2
            ) {

                return res.status(400).json({

                    error:
                        "Please enter a valid name."

                });

            }


            if (
                !cleanEmail.includes("@")
            ) {

                return res.status(400).json({

                    error:
                        "Please enter a valid email address."

                });

            }


            if (
                String(password).length < 6
            ) {

                return res.status(400).json({

                    error:
                        "Password must contain at least 6 characters."

                });

            }


            const existingUser =
                db.prepare(`
                    SELECT id
                    FROM users
                    WHERE email = ?
                `).get(
                    cleanEmail
                );


            if (existingUser) {

                return res.status(409).json({

                    error:
                        "An account with this email already exists."

                });

            }


            const hashedPassword =
                await bcrypt.hash(
                    String(password),
                    10
                );


            const result =
                db.prepare(`
                    INSERT INTO users
                    (
                        name,
                        email,
                        password,
                        phone
                    )
                    VALUES (?, ?, ?, ?)
                `).run(

                    cleanName,

                    cleanEmail,

                    hashedPassword,

                    phone
                        ? String(phone).trim()
                        : null
                );
                // Create a ₹5,000 demo wallet for the new user
db.prepare(`
    INSERT OR IGNORE INTO wallets (
        user_id,
        balance
    )
    VALUES (?, 5000)
`).run(result.lastInsertRowid);

console.log(
    `Demo wallet created for user: ${cleanEmail}`
);


            console.log(
                `New user registered: ${cleanEmail}`
            );


            return res.status(201).json({

                success: true,

                message:
                    "Registration successful. Please login.",

                userId:
                    result.lastInsertRowid

            });


        } catch (error) {

            console.error(
                "Registration Error:",
                error
            );

            return res.status(500).json({

                error:
                    "Unable to create account."

            });

        }

    }
);



app.post(
    "/api/login",
    async (req, res) => {

        try {

            const {
                email,
                password
            } = req.body;


            if (
                !email ||
                !password
            ) {

                return res.status(400).json({

                    error:
                        "Email and password are required."

                });

            }


            const cleanEmail =
                String(email)
                    .trim()
                    .toLowerCase();


            const user =
                db.prepare(`
                    SELECT *
                    FROM users
                    WHERE email = ?
                `).get(
                    cleanEmail
                );


            if (!user) {

                return res.status(401).json({

                    error:
                        "Invalid email or password."

                });

            }


            const passwordMatch =
                await bcrypt.compare(
                    String(password),
                    user.password
                );


            if (!passwordMatch) {

                return res.status(401).json({

                    error:
                        "Invalid email or password."

                });

            }


            db.prepare(`
                UPDATE users
                SET last_login = CURRENT_TIMESTAMP
                WHERE id = ?
            `).run(
                user.id
            );


            req.session.user = {

                id:
                    user.id,

                name:
                    user.name,

                email:
                    user.email

            };


            

            req.session.save(
                error => {

                    if (error) {

                        console.error(
                            "Session Save Error:",
                            error
                        );

                        return res.status(500).json({

                            error:
                                "Login successful, but the login session could not be saved."

                        });

                    }


                    console.log(
                        `User logged in: ${user.email}`
                    );


                    return res.json({

                        success: true,

                        message:
                            "Login successful.",

                        user: {

                            id:
                                user.id,

                            name:
                                user.name,

                            email:
                                user.email

                        }

                    });

                }
            );


        } catch (error) {

            console.error(
                "Login Error:",
                error
            );

            return res.status(500).json({

                error:
                    "Unable to login."

            });

        }

    }
);

app.get("/api/wallet", (req, res) => {

    try {

        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login to view your wallet."
            });
        }

        const userId = req.session.user.id;

        const wallet = db.prepare(`
            SELECT balance
            FROM wallets
            WHERE user_id = ?
        `).get(userId);

        if (!wallet) {
            return res.status(404).json({
                success: false,
                message: "Wallet not found."
            });
        }

        return res.json({
            success: true,
            balance: wallet.balance
        });

    } catch (error) {

        console.error("Get Wallet Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load wallet."
        });

    }

});



app.post("/api/wallet/add-money", (req, res) => {

    try {

        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login to add demo money."
            });
        }

        const userId = req.session.user.id;
        const amount = Number(req.body.amount);

        const allowedAmounts = [
            500,
            1000,
            2000,
            5000
        ];

        if (!allowedAmounts.includes(amount)) {
            return res.status(400).json({
                success: false,
                message: "Choose ₹500, ₹1,000, ₹2,000 or ₹5,000."
            });
        }

        const addMoney = db.transaction(() => {

            const wallet = db.prepare(`
                SELECT balance
                FROM wallets
                WHERE user_id = ?
            `).get(userId);

            if (!wallet) {
                throw new Error("Wallet not found.");
            }

            const newBalance = wallet.balance + amount;

            db.prepare(`
                UPDATE wallets
                SET balance = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            `).run(newBalance, userId);

            const transactionId =
                "WLT" + Date.now() +
                Math.floor(Math.random() * 1000);

            db.prepare(`
                INSERT INTO wallet_transactions (
                    transaction_id,
                    user_id,
                    transaction_type,
                    amount,
                    balance_after,
                    payment_method,
                    description,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                transactionId,
                userId,
                "CREDIT",
                amount,
                newBalance,
                "DEMO WALLET TOP-UP",
                "Demo money added",
                "SUCCESS - DEMO"
            );

            return {
                balance: newBalance,
                transactionId
            };

        });

        const result = addMoney();

        return res.json({
            success: true,
            message: "Demo money added successfully.",
            balance: result.balance,
            transactionId: result.transactionId
        });

    } catch (error) {

        console.error("Add Wallet Money Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to add demo money."
        });

    }

});


// ------------------------------------------------
// GET CURRENT USER'S WALLET TRANSACTIONS
// ------------------------------------------------

app.get("/api/wallet/transactions", (req, res) => {

    try {

        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Please login to view transactions."
            });
        }

        const userId = req.session.user.id;

        const transactions = db.prepare(`
            SELECT
                transaction_id,
                transaction_type,
                amount,
                balance_after,
                payment_method,
                description,
                status,
                created_at
            FROM wallet_transactions
            WHERE user_id = ?
            ORDER BY id DESC
        `).all(userId);

        return res.json({
            success: true,
            transactions
        });

    } catch (error) {

        console.error("Wallet Transactions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load wallet transactions."
        });

    }

});



app.get(
    "/api/me",
    (req, res) => {

        console.log(
            "Checking current session:",
            req.session.user
                ? req.session.user.email
                : "No logged-in user"
        );


        if (
            !req.session.user
        ) {

            return res.json({

                loggedIn: false

            });

        }


        return res.json({

            loggedIn: true,

            user:
                req.session.user

        });

    }
);



app.post(
    "/api/logout",
    (req, res) => {

        req.session.destroy(
            error => {

                if (error) {

                    console.error(
                        "Logout Error:",
                        error
                    );

                    return res.status(500).json({

                        error:
                            "Unable to logout."

                    });

                }


                res.clearCookie(
                    "connect.sid",
                    {
                        httpOnly: true,
                        secure: false,
                        sameSite: "lax"
                    }
                );


                return res.json({

                    success: true,

                    message:
                        "Logout successful."

                });

            }
        );

    }
);



app.post(
    "/api/bookings/create",
    (req, res) => {

        try {

            

            if (!req.session.user) {

                return res.status(401).json({
                    success: false,
                    error: "Please login before booking."
                });

            }

        

            const {
                pnr,
                trainNumber,
                trainName,
                source,
                destination,
                journeyDate,
                travelClass,
                passengerName,
                passengerAge,
                passengerGender,
                passengerMobile,
                fare,
                paymentMethod
            } = req.body;

            const userId = req.session.user.id;
            const ticketFare = Number(fare);

           
            if (
                !pnr ||
                !trainNumber ||
                !trainName ||
                !source ||
                !destination ||
                !journeyDate ||
                !travelClass ||
                !passengerName ||
                !passengerAge ||
                !passengerGender ||
                !passengerMobile
            ) {

                return res.status(400).json({
                    success: false,
                    error: "Required booking information is missing."
                });

            }

            if (
                !Number.isFinite(ticketFare) ||
                ticketFare <= 0
            ) {

                return res.status(400).json({
                    success: false,
                    error: "Invalid ticket fare."
                });

            }


            const allowedPaymentMethods = [
                "wallet",
                "upi",
                "card",
                "netbanking"
            ];

            if (
                !allowedPaymentMethods.includes(paymentMethod)
            ) {

                return res.status(400).json({
                    success: false,
                    error: "Please select a valid demo payment method."
                });

            }

            

            const existingBooking = db.prepare(`
                SELECT id
                FROM bookings
                WHERE pnr = ?
            `).get(String(pnr));

            if (existingBooking) {

                return res.status(409).json({
                    success: false,
                    error: "This PNR already exists. Please try again."
                });

            }


            const createBookingTransaction = db.transaction(() => {

                const wallet = db.prepare(`
                    SELECT balance
                    FROM wallets
                    WHERE user_id = ?
                `).get(userId);

                if (!wallet) {
                    throw new Error("WALLET_NOT_FOUND");
                }

                let newBalance = Number(wallet.balance);

               

                if (paymentMethod === "wallet") {

                    if (newBalance < ticketFare) {
                        throw new Error("INSUFFICIENT_BALANCE");
                    }

                    newBalance -= ticketFare;

                    db.prepare(`
                        UPDATE wallets
                        SET balance = ?,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE user_id = ?
                    `).run(
                        newBalance,
                        userId
                    );

                    const transactionId =
                        "PAY" +
                        Date.now() +
                        Math.floor(Math.random() * 10000);

                    db.prepare(`
                        INSERT INTO wallet_transactions (
                            transaction_id,
                            user_id,
                            transaction_type,
                            amount,
                            balance_after,
                            payment_method,
                            description,
                            status
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `).run(
                        transactionId,
                        userId,
                        "DEBIT",
                        ticketFare,
                        newBalance,
                        "DEMO WALLET",
                        "Demo train ticket payment - PNR " + pnr,
                        "SUCCESS - DEMO"
                    );

                }

               

                const bookingResult = db.prepare(`
                    INSERT INTO bookings (
                        user_id,
                        pnr,
                        train_number,
                        train_name,
                        source,
                        destination,
                        journey_date,
                        travel_class,
                        passenger_name,
                        passenger_age,
                        passenger_gender,
                        passenger_mobile,
                        fare,
                        status
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                    userId,
                    String(pnr),
                    String(trainNumber),
                    String(trainName),
                    String(source),
                    String(destination),
                    String(journeyDate),
                    String(travelClass),
                    String(passengerName),
                    Number(passengerAge),
                    String(passengerGender),
                    String(passengerMobile),
                    ticketFare,
                    "CONFIRMED - DEMO"
                );

                return {
                    bookingId: bookingResult.lastInsertRowid,
                    pnr: String(pnr),
                    fare: ticketFare,
                    paymentMethod,
                    balance: newBalance
                };

            });


            const result = createBookingTransaction();

            console.log(
                `Demo booking saved. PNR: ${result.pnr}; Payment: ${paymentMethod}`
            );

            return res.status(201).json({
                success: true,
                message: "Demo payment successful and booking confirmed.",
                bookingId: result.bookingId,
                pnr: result.pnr,
                fare: result.fare,
                paymentMethod: result.paymentMethod,
                walletBalance: result.balance,
                status: "CONFIRMED - DEMO"
            });

        } catch (error) {

            console.error("Booking Payment Error:", error);

            if (error.message === "INSUFFICIENT_BALANCE") {

                return res.status(400).json({
                    success: false,
                    error: "Insufficient demo wallet balance. Please add demo money or select another payment method."
                });

            }

            if (error.message === "WALLET_NOT_FOUND") {

                return res.status(404).json({
                    success: false,
                    error: "Demo wallet not found. Please contact the administrator."
                });

            }

            if (
                error.code === "SQLITE_CONSTRAINT_UNIQUE"
            ) {

                return res.status(409).json({
                    success: false,
                    error: "This PNR already exists. Please try again."
                });

            }

            return res.status(500).json({
                success: false,
                error: "Unable to complete the demo booking."
            });

        }

    }
);


app.get(
    "/api/bookings",
    (req, res) => {

        try {

            if (!req.session.user) {

                return res.status(401).json({

                    error:
                        "Please login first."

                });

            }


            const bookings =
                db.prepare(`
                    SELECT
                        id,
                        pnr,
                        train_number,
                        train_name,
                        source,
                        destination,
                        journey_date,
                        travel_class,
                        passenger_name,
                        passenger_age,
                        passenger_gender,
                        passenger_mobile,
                        fare,
                        status,
                        booked_at
                    FROM bookings
                    WHERE user_id = ?
                    ORDER BY id DESC
                `).all(
                    req.session.user.id
                );


            return res.json({

                success: true,

                bookings:
                    bookings

            });


        } catch (error) {

            console.error(
                "Get Bookings Error:",
                error
            );


            return res.status(500).json({

                error:
                    "Unable to load bookings."

            });

        }

    }
);
const bookingColumns =
    db.prepare(`
        PRAGMA table_info(bookings)
    `).all();

const hasPassengerMobile =
    bookingColumns.some(
        column =>
            column.name === "passenger_mobile"
    );

if (!hasPassengerMobile) {

    db.exec(`
        ALTER TABLE bookings
        ADD COLUMN passenger_mobile TEXT
    `);

    console.log(
        "Booking database updated: passenger_mobile column added."
    );
}



app.get(
    "/api/bookings/pnr/:pnr",
    (req, res) => {

        try {

            const pnr =
                String(req.params.pnr).trim();


            if (!pnr) {

                return res.status(400).json({

                    error:
                        "PNR is required."

                });

            }


            const booking =
                db.prepare(`
                    SELECT
                        id,
                        pnr,
                        train_number,
                        train_name,
                        source,
                        destination,
                        journey_date,
                        travel_class,
                        passenger_name,
                        passenger_age,
                        passenger_gender,
                        passenger_mobile,
                        fare,
                        status,
                        booked_at
                    FROM bookings
                    WHERE pnr = ?
                `).get(pnr);


            if (!booking) {

                return res.status(404).json({

                    error:
                        "PNR not found in the demo database."

                });

            }


            return res.json({

                success: true,

                booking:
                    booking

            });


        } catch (error) {

            console.error(
                "PNR Search Error:",
                error
            );


            return res.status(500).json({

                error:
                    "Unable to check PNR status."

            });

        }

    }
);



app.post(
    "/api/admin/login",
    async (req, res) => {

        try {

            const {
                email,
                password
            } = req.body;


            if (
                !email ||
                !password
            ) {

                return res.status(400).json({

                    error:
                        "Admin email and password are required."

                });

            }


            const cleanEmail =
                String(email)
                    .trim()
                    .toLowerCase();


            const admin =
                db.prepare(`
                    SELECT *
                    FROM admins
                    WHERE email = ?
                `).get(
                    cleanEmail
                );


            if (!admin) {

                return res.status(401).json({

                    error:
                        "Invalid admin email or password."

                });

            }


            const passwordMatch =
                await bcrypt.compare(
                    String(password),
                    admin.password
                );


            if (!passwordMatch) {

                return res.status(401).json({

                    error:
                        "Invalid admin email or password."

                });

            }


            req.session.admin = {

                id:
                    admin.id,

                email:
                    admin.email

            };


            req.session.save(
                error => {

                    if (error) {

                        console.error(
                            "Admin Session Save Error:",
                            error
                        );

                        return res.status(500).json({

                            error:
                                "Admin login session could not be saved."

                        });

                    }


                    console.log(
                        `Admin logged in: ${admin.email}`
                    );


                    return res.json({

                        success: true,

                        message:
                            "Admin login successful.",

                        admin: {

                            id:
                                admin.id,

                            email:
                                admin.email

                        }

                    });

                }
            );


        } catch (error) {

            console.error(
                "Admin Login Error:",
                error
            );


            return res.status(500).json({

                error:
                    "Unable to login as administrator."

            });

        }

    }
);


app.get(
    "/api/admin/me",
    (req, res) => {

        if (!req.session.admin) {

            return res.json({

                loggedIn: false

            });

        }


        return res.json({

            loggedIn: true,

            admin:
                req.session.admin

        });

    }
);



app.get(
    "/api/admin/users",
    (req, res) => {

        try {

            if (!req.session.admin) {

                return res.status(401).json({

                    error:
                        "Administrator login required."

                });

            }


            const users =
                db.prepare(`
                    SELECT
                        id,
                        name,
                        email,
                        phone,
                        created_at,
                        last_login
                    FROM users
                    ORDER BY id DESC
                `).all();


            return res.json({

                success: true,

                users:
                    users

            });


        } catch (error) {

            console.error(
                "Admin Users Error:",
                error
            );


            return res.status(500).json({

                error:
                    "Unable to load users."

            });

        }

    }
);



app.get(
    "/api/admin/bookings",
    (req, res) => {

        try {

            if (!req.session.admin) {

                return res.status(401).json({

                    error:
                        "Administrator login required."

                });

            }


            const bookings =
                db.prepare(`
                    SELECT
                        bookings.*,
                        users.name AS account_name,
                        users.email AS account_email
                    FROM bookings
                    LEFT JOIN users
                        ON bookings.user_id = users.id
                    ORDER BY bookings.id DESC
                `).all();


            return res.json({

                success: true,

                bookings:
                    bookings

            });


        } catch (error) {

            console.error(
                "Admin Bookings Error:",
                error
            );


            return res.status(500).json({

                error:
                    "Unable to load bookings."

            });

        }

    }
);



app.post(
    "/api/admin/logout",
    (req, res) => {

        req.session.admin = null;


        req.session.save(
            error => {

                if (error) {

                    console.error(
                        "Admin Logout Error:",
                        error
                    );

                    return res.status(500).json({

                        error:
                            "Unable to logout administrator."

                    });

                }


                return res.json({

                    success: true,

                    message:
                        "Admin logout successful."

                });

            }
        );

    }
);


app.post(
    "/api/chat",
    async (req, res) => {

        try {

            const message =
                String(
                    req.body.message ||
                    req.body.prompt ||
                    ""
                ).trim();


            if (!message) {

                return res.status(400).json({

                    error:
                        "Please enter a message."

                });

            }


            console.log(
                "AI Chatbot question:",
                message
            );


            const lowerMessage =
                message.toLowerCase();



            const matchingTrains =
                trains
                    .filter(train => {

                        const searchableText =
                            JSON.stringify(
                                train
                            ).toLowerCase();

                        const words =
                            lowerMessage
                                .split(/\s+/)
                                .filter(
                                    word =>
                                        word.length >= 3
                                );

                        return words.some(
                            word =>
                                searchableText.includes(
                                    word
                                )
                        );

                    })
                    .slice(0, 30);


            let trainContext =
                "No specific train records matched the question.";


            if (
                matchingTrains.length > 0
            ) {

                trainContext =
                    JSON.stringify(
                        matchingTrains,
                        null,
                        2
                    );

            }


            const prompt = `

You are the AI assistant for
"AI Smart Train Assistant".

Your job is to help passengers with:

1. Train information
2. Train routes
3. Railway stations
4. Journey planning
5. Booking guidance
6. PNR guidance
7. Travel classes
8. Railway travel tips
9. Tourism suggestions
10. Packing advice
11. General railway questions

Important rules:

- Give professional and helpful answers.
- Use the supplied train dataset when train information is requested.
- Do not invent train numbers, timings, fares or routes.
- Clearly say when information is only demo data.
- This project does not provide real-time railway data.
- Do not claim that a train is currently running unless real-time data is actually available.
- If the user asks something unrelated to railway travel, answer briefly and politely.
- Use simple language that passengers can understand.
- Do not use hashtags.
- Do not use asterisks.
- Do not use Markdown headings with #.
- Do not surround the answer with quotation marks.
- Present important information point by point using numbered points or normal bullet points.
- Keep the response organized and professional.

Train dataset records relevant to the question:

${trainContext}

Passenger question:

${message}

Now provide the best possible answer.
`;


            const response =
                await generateWithRetry(
                    prompt
                );


            const answer =
                String(
                    response.text ||
                    ""
                ).trim();


            if (!answer) {

                return res.status(500).json({

                    error:
                        "The AI did not return a response."

                });

            }


            return res.json({

                success: true,

                reply:
                    answer,

                answer:
                    answer

            });


        } catch (error) {

            console.error(
                "AI Chat Error:",
                error
            );


            return res.status(503).json({

                error:
                    "The AI service is temporarily unavailable. Please try again."

            });

        }

    }
);



app.post(
    "/api/travel-plan",
    async (req, res) => {

        try {

            const {
                destination,
                startingStation,
                days,
                budget,
                passengers
            } = req.body;


            const cleanDestination =
                String(
                    destination || ""
                ).trim();


            const cleanStartingStation =
                String(
                    startingStation || ""
                ).trim();


            const numberOfDays =
                Number(days);


            const travelBudget =
                Number(budget);


            const numberOfPassengers =
                Number(passengers) || 1;


            if (!cleanDestination) {

                return res.status(400).json({

                    error:
                        "Please enter a destination."

                });

            }


            if (
                !Number.isFinite(numberOfDays) ||
                numberOfDays < 1
            ) {

                return res.status(400).json({

                    error:
                        "Please enter a valid number of days."

                });

            }


            if (
                !Number.isFinite(travelBudget) ||
                travelBudget < 0
            ) {

                return res.status(400).json({

                    error:
                        "Please enter a valid budget."

                });

            }


            const destinationLower =
                cleanDestination.toLowerCase();


            const startingLower =
                cleanStartingStation.toLowerCase();


            const selectedTrains =
                trains
                    .filter(train => {

                        const source =
                            String(
                                train.source ||
                                train.from ||
                                ""
                            ).toLowerCase();


                        const destinationName =
                            String(
                                train.destination ||
                                train.to ||
                                ""
                            ).toLowerCase();


                        const sourceCode =
                            String(
                                train.sourceCode ||
                                ""
                            ).toLowerCase();


                        const destinationCode =
                            String(
                                train.destinationCode ||
                                ""
                            ).toLowerCase();


                        const startMatch =
                            !startingLower ||
                            source.includes(
                                startingLower
                            ) ||
                            sourceCode.includes(
                                startingLower
                            );


                        const destinationMatch =
                            destinationName.includes(
                                destinationLower
                            ) ||
                            destinationCode.includes(
                                destinationLower
                            );


                        return (
                            startMatch &&
                            destinationMatch
                        );

                    })
                    .slice(0, 20);


            let trainContext =
                "No matching train was found in the local demo dataset.";


            if (
                selectedTrains.length > 0
            ) {

                trainContext =
                    JSON.stringify(
                        selectedTrains,
                        null,
                        2
                    );

            }


            const prompt = `

You are an AI Travel Planner inside
the AI Smart Train Assistant website.

Create a practical railway-based travel plan.

Destination:
${cleanDestination}

Starting station:
${cleanStartingStation || "Not specified"}

Number of days:
${numberOfDays}

Budget:
₹${travelBudget}

Passengers:
${numberOfPassengers}

Use these train records when relevant:

${trainContext}

Requirements:

1. Suggest a suitable railway journey.
2. Explain the journey clearly.
3. Suggest a day-by-day itinerary.
4. Suggest reasonable sightseeing activities.
5. Suggest food and local travel ideas.
6. Give packing suggestions.
7. Consider the provided budget.
8. Give approximate costs as estimates only.
9. Do not invent exact train timings or fares.
10. Clearly identify demo or estimated information.
11. If no train matches, say so and give general planning guidance.
12. Do not use hashtags.
13. Do not use asterisks.
14. Do not use Markdown # headings.
15. Keep the response professional.
16. Present the plan point by point.

Create the travel plan now.
`;


            const response =
                await generateWithRetry(
                    prompt
                );


            const answer =
                String(
                    response.text ||
                    ""
                ).trim();


            return res.json({

                success: true,

                plan:
                    answer,

                reply:
                    answer,

                matchingTrains:
                    selectedTrains

            });


        } catch (error) {

            console.error(
                "Travel Planner Error:",
                error
            );


            return res.status(503).json({

                error:
                    "Travel Planner is temporarily unavailable. Please try again."

            });

        }

    }
);



app.post(
    "/api/tourism",
    async (req, res) => {

        try {

            const {
                destination,
                travelType,
                tourismType,
                days,
                budget
            } = req.body;


            const cleanDestination =
                String(
                    destination || ""
                ).trim();



            const selectedTravelType =
                String(
                    travelType ||
                    tourismType ||
                    "General"
                ).trim();


            const numberOfDays =
                Number(days) || 1;


            const travelBudget =
                Number(budget) || 0;


            if (!cleanDestination) {

                return res.status(400).json({

                    error:
                        "Please enter a destination."

                });

            }


            const prompt = `

You are a professional tourism assistant
inside the AI Smart Train Assistant website.

Destination:
${cleanDestination}

Travel type:
${selectedTravelType}

Number of days:
${numberOfDays}

Budget:
₹${travelBudget}

Provide useful tourism recommendations.

Include:

1. Important places to visit
2. Recommended activities
3. Suggested day-wise sightseeing
4. Local food suggestions
5. Local transportation guidance
6. Approximate budget categories
7. Best general travel tips
8. Safety and practical travel advice

Important:

- Do not claim real-time information.
- Do not invent ticket prices.
- Clearly identify estimated costs.
- Keep the response professional.
- Do not use hashtags.
- Do not use asterisks.
- Do not use Markdown # headings.
- Present information point by point.
`;


            const response =
                await generateWithRetry(
                    prompt
                );


            const answer =
                String(
                    response.text ||
                    ""
                ).trim();


            return res.json({

                success: true,

                recommendations:
                    answer,

                reply:
                    answer

            });


        } catch (error) {

            console.error(
                "Tourism Error:",
                error
            );


            return res.status(503).json({

                error:
                    "Tourism recommendations are temporarily unavailable."

            });

        }

    }
);



const PORT =
    process.env.PORT ||
    5000;


app.listen(
    PORT,
    () => {

        console.log(
            "================================================"
        );

        console.log(
            "AI Smart Train Assistant Backend"
        );

        console.log(
            `Server running on http://localhost:${PORT}`
        );

        console.log(
            "User login system: READY"
        );

        console.log(
            "Admin login system: READY"
        );

        console.log(
            "SQLite database: READY"
        );

        console.log(
            `Train dataset: ${trains.length} trains loaded`
        );

        console.log(
            "AI Chatbot: READY"
        );

        console.log(
            "AI Travel Planner: READY"
        );

        console.log(
            "Tourism Recommendations: READY"
        );

        console.log(
            "Demo Booking System: READY"
        );

        console.log(
            "PNR System: READY"
        );

        console.log(
            "================================================"
        );

    }
);
