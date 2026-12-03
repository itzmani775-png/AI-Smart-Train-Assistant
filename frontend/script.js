
const API_BASE = "https://ai-smart-train-assistant.onrender.com";
let trains = [];
let selectedTrain = null;



async function checkLogin() {
    try {
        const response = await fetch(`${API_BASE}/api/me`, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        if (!data.loggedIn) {
            window.location.replace("login.html");
            return;
        }

        const userDisplay = document.getElementById("loggedInUser");

        if (userDisplay && data.user) {
            userDisplay.textContent = "Welcome " + data.user.name;
        }

    } catch (error) {
        console.error("Login check failed:", error);
        window.location.replace("login.html");
    }
}

checkLogin();



async function loadTrains() {
    try {
        const response = await fetch(`${API_BASE}/api/trains`);

        if (!response.ok) {
            throw new Error("Unable to load trains.json");
        }

        trains = await response.json();

        console.log(`Loaded ${trains.length} trains from trains.json`);

        createStationAutocomplete();

    } catch (error) {
        console.error("Train data loading error:", error);

        const results = document.getElementById("trainResults");

        if (results) {
            results.innerHTML = `
                <div class="error-message">
                    Unable to load train data.
                    Please check whether trains.json exists inside the data folder.
                </div>
            `;
        }
    }
}

loadTrains();



function getClassDisplayName(classCode) {

    const classNames = {
        GEN: "General",
        SL: "Sleeper",
        "3A": "AC 3 Tier",
        "2A": "AC 2 Tier",
        "1A": "AC First Class"
    };

    return classNames[classCode] || classCode || "General";
}



function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}



function formatAIResponse(text) {

    if (!text) {
        return "<p>No AI response was received.</p>";
    }

    let cleaned = String(text)
        .replace(/\r/g, "")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/^#{1,6}\s*/gm, "")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/__(.*?)__/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/_(.*?)_/g, "$1");

    const lines = cleaned
        .split("\n")
        .map(line => line.trim())
        .filter(line => line !== "");

    let html = "";
    let listItems = [];

    function closeList() {

        if (listItems.length > 0) {

            html += "<ol>";

            listItems.forEach(item => {
                html += `<li>${escapeHTML(item)}</li>`;
            });

            html += "</ol>";

            listItems = [];
        }
    }

    lines.forEach(line => {

        line = line.replace(/^[•▪◦\-]\s*/, "");

        const numberedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);

        if (numberedMatch) {
            listItems.push(numberedMatch[2]);
            return;
        }

        const headingMatch = line.match(/^([A-Z][A-Z\s&:/-]{3,})$/);

        if (headingMatch) {

            closeList();

            html += `<h4>${escapeHTML(line)}</h4>`;

            return;
        }

        closeList();

        html += `<p>${escapeHTML(line)}</p>`;
    });

    closeList();

    return html;
}



const searchButton = document.getElementById("searchButton");

if (searchButton) {

    searchButton.addEventListener("click", function () {

        const sourceInput = document.getElementById("source");
        const destinationInput = document.getElementById("destination");
        const journeyDateInput = document.getElementById("journeyDate");
        const travelClassInput = document.getElementById("travelClass");
        const trainResults = document.getElementById("trainResults");

        if (!sourceInput || !destinationInput || !journeyDateInput || !travelClassInput) {
            return;
        }

        const source = sourceInput.value.trim().toLowerCase();
        const destination = destinationInput.value.trim().toLowerCase();
        const journeyDate = journeyDateInput.value;
        const travelClass = travelClassInput.value;

        if (!source || !destination || !journeyDate || !travelClass) {

            alert("Please enter source, destination, journey date and travel class.");

            return;
        }

        if (source === destination) {

            alert("Source and destination cannot be the same.");

            return;
        }

        if (!trains.length) {

            trainResults.innerHTML = `
                <div class="error-message">
                    Train data is not loaded yet. Please try again.
                </div>
            `;

            return;
        }


        const matchingTrains = trains.filter(train => {

            const trainSource =
                `${train.source || ""} ${train.sourceCode || ""}`.toLowerCase();

            const trainDestination =
                `${train.destination || ""} ${train.destinationCode || ""}`.toLowerCase();

            const sourceMatch = trainSource.includes(source);

            const destinationMatch =
                trainDestination.includes(destination);

            const classes =
                Array.isArray(train.classes)
                    ? train.classes
                    : [];

            const classMatch =
                classes.includes(travelClass);

            return sourceMatch &&
                   destinationMatch &&
                   classMatch;
        });


        if (matchingTrains.length === 0) {

            trainResults.innerHTML = `
                <div class="no-results">
                    <h3>No matching trains found</h3>
                    <p>
                        No demo train was found for the selected
                        source, destination and travel class.
                    </p>
                </div>
            `;

            return;
        }


        trainResults.innerHTML = matchingTrains
            .slice(0, 30)
            .map((train, index) => {

                const classes =
                    Array.isArray(train.classes)
                        ? train.classes
                        : [];

                const fare =
    train.demoFare?.[travelClass] ??
    "Not available";

                return `
                    <div class="train-card">

                        <div class="train-card-header">

                            <div>
                                <h3>
                                    ${escapeHTML(train.trainName || "Demo Express")}
                                </h3>

                                <p>
                                    Train No:
                                    ${escapeHTML(train.trainNumber || train.number || "N/A")}
                                </p>
                            </div>

                            <span class="demo-badge">
                                DEMO
                            </span>

                        </div>


                        <div class="train-route">

                            <div>
                                <strong>
                                    ${escapeHTML(train.source || sourceInput.value)}
                                </strong>

                                <small>
                                    ${escapeHTML(train.departure || "N/A")}
                                </small>
                            </div>

                            <div class="route-arrow">
                                →
                            </div>

                            <div>
                                <strong>
                                    ${escapeHTML(train.destination || destinationInput.value)}
                                </strong>

                                <small>
                                    ${escapeHTML(train.arrival || "N/A")}
                                </small>
                            </div>

                        </div>


                        <div class="train-details">

                            <span>
                                Class:
                                ${escapeHTML(getClassDisplayName(travelClass))}
                            </span>

                            <span>
                                Fare:
                                ₹${escapeHTML(fare)}
                            </span>

                            <span>
                                Duration:
    ${train.durationMinutes
        ? `${Math.floor(train.durationMinutes / 60)}h ${train.durationMinutes % 60}m`
        : "Not available"}
                            </span>
<span>
    Available Tickets:
    ${
        train.demoAvailability
            ? `
                SL: ${train.demoAvailability.SL ?? 0}
                |
                3A: ${train.demoAvailability["3A"] ?? 0}
                |
                2A: ${train.demoAvailability["2A"] ?? 0}
                |
                1A: ${train.demoAvailability["1A"] ?? 0}
              `
            : "Not available"
    }
</span>
                        </div>


                        <button
                            type="button"
                            class="button book-train-button"
                            data-index="${index}"
                        >
                            Book This Train
                        </button>

                    </div>
                `;

            })
            .join("");


        const resultCards =
            trainResults.querySelectorAll(".book-train-button");

        resultCards.forEach(button => {

            button.addEventListener("click", function () {

                const index =
                    Number(this.getAttribute("data-index"));

                selectedTrain =
                    matchingTrains[index];

                    console.log("SELECTED TRAIN:", selectedTrain);

                openBookingForm();

            });

        });

    });
}



function openBookingForm() {

    const bookingSection =
        document.getElementById("booking");

    if (!bookingSection) {
        return;
    }

    bookingSection.scrollIntoView({
        behavior: "smooth"
    });


    const selectedTrainDetails =
        document.getElementById("selectedTrainDetails");

    if (selectedTrainDetails && selectedTrain) {
        const bookingClass =
    document.getElementById("bookingTravelClass")?.value || "Sleeper";

const classCodeMap = {
    "General": "GN",
    "Sleeper": "SL",
    "3A": "3A",
    "2A": "2A",
    "1A": "1A"
};

const bookingClassCode =
    classCodeMap[bookingClass] || bookingClass;

const selectedFare =
    selectedTrain.demoFare?.[bookingClassCode] ?? "Not available";

        selectedTrainDetails.innerHTML = `

            <div class="selected-train-card">

                <h3>
                    ${escapeHTML(
                        selectedTrain.trainName ||
                        "Demo Express"
                    )}
                </h3>

                <p>
                    Train No:
                    ${escapeHTML(
                        selectedTrain.trainNumber ||
                        selectedTrain.number ||
                        "N/A"
                    )}
                </p>

                <p>
                    Route:
                    ${escapeHTML(selectedTrain.source || "N/A")}
                    →
                    ${escapeHTML(selectedTrain.destination || "N/A")}
                </p>

              <p>
    Departure:
    ${escapeHTML(
        selectedTrain.departure || "N/A"
    )}
</p>

               <p>
    Arrival:
    ${escapeHTML(
        selectedTrain.arrival || "N/A"
    )}
</p>
<p>
    Duration:
    ${
        selectedTrain.durationMinutes
            ? `${Math.floor(selectedTrain.durationMinutes / 60)}h ${selectedTrain.durationMinutes % 60}m`
            : "Not available"
    }
</p>
<p>
    Fare:
    ₹${escapeHTML(String(selectedFare))}
</p>

            </div>
        `;
    }
}


const confirmBookingButton =
    document.getElementById("confirmBookingButton");

if (confirmBookingButton) {

    confirmBookingButton.addEventListener(
        "click",
        confirmBooking
    );
}



async function confirmBooking() {

    if (!selectedTrain) {
        alert("Please select a train first.");
        return;
    }

    const passengerName =
        document.getElementById("passengerName")?.value.trim();

    const passengerAge =
        document.getElementById("passengerAge")?.value;

    const passengerGender =
        document.getElementById("passengerGender")?.value;

    const passengerMobile =
        document.getElementById("passengerMobile")?.value.trim();

    const journeyDate =
        document.getElementById("bookingJourneyDate")?.value ||
        document.getElementById("journeyDate")?.value;

    const selectedClass =
        document.getElementById("bookingTravelClass")?.value ||
        document.getElementById("travelClass")?.value;

    const classCodeMap = {
        "General": "GN",
        "Sleeper": "SL",
        "3A": "3A",
        "2A": "2A",
        "1A": "1A"
    };

    const travelClass =
        classCodeMap[selectedClass] || selectedClass;

    
    if (!passengerName) {
        alert("Please enter passenger name.");
        return;
    }

    if (
        !passengerAge ||
        !Number.isInteger(Number(passengerAge)) ||
        Number(passengerAge) < 1 ||
        Number(passengerAge) > 120
    ) {
        alert("Please enter a valid passenger age.");
        return;
    }

    if (!passengerGender) {
        alert("Please select passenger gender.");
        return;
    }

    if (!/^[0-9]{10}$/.test(passengerMobile || "")) {
        alert("Please enter a valid 10-digit mobile number.");
        return;
    }

    if (!journeyDate) {
        alert("Please select journey date.");
        return;
    }

    if (!travelClass) {
        alert("Please select travel class.");
        return;
    }


    const fareClassMap = {
        "General": "GN",
        "Sleeper": "SL",
        "3A": "3A",
        "2A": "2A",
        "1A": "1A"
    };

    const fareCode =
        fareClassMap[selectedClass] || travelClass;

    const fare = Number(selectedTrain.demoFare?.[fareCode]);

    if (!Number.isFinite(fare) || fare <= 0) {
        alert("The fare for this train and class is unavailable.");
        return;
    }


    const pnr =
        "PNR" + Date.now().toString().slice(-8);

    const bookingData = {

        pnr,

        trainNumber:
            selectedTrain.trainNumber ||
            selectedTrain.number ||
            "",

        trainName:
            selectedTrain.trainName ||
            selectedTrain.name ||
            "Demo Express",

        source:
            selectedTrain.source || "",

        destination:
            selectedTrain.destination || "",

        journeyDate,

        travelClass,

        passengerName,

        passengerAge: Number(passengerAge),

        passengerGender,

        passengerMobile,

        fare,

        status: "CONFIRMED - DEMO"

    };


    window.pendingDemoBooking = bookingData;


    document.getElementById("paymentTrainName").textContent =
        bookingData.trainName;

    document.getElementById("paymentPassengerName").textContent =
        bookingData.passengerName;

    document.getElementById("paymentTravelClass").textContent =
        bookingData.travelClass;

    document.getElementById("paymentFare").textContent =
        fare.toLocaleString("en-IN", {
            style: "currency",
            currency: "INR"
        });

    document.getElementById("paymentMessage").textContent = "";


    const paymentSection =
        document.getElementById("paymentSection");

    if (!paymentSection) {
        alert("Payment section not found. Please check index.html.");
        return;
    }

    paymentSection.style.display = "block";

    paymentSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });


    try {

        const response = await fetch(
            `${API_BASE}/api/wallet`,
            {
                method: "GET",
                credentials: "include"
            }
        );

        const data = await response.json();

        if (response.ok && data.success) {

            const balanceText =
                Number(data.balance).toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR"
                });

            document.getElementById(
                "paymentWalletBalance"
            ).textContent = balanceText;

        } else {

            document.getElementById(
                "paymentWalletBalance"
            ).textContent = "Unavailable";

        }

    } catch (error) {

        console.error("Unable to load wallet balance:", error);

        document.getElementById(
            "paymentWalletBalance"
        ).textContent = "Unavailable";

    }

}



function displayDemoTicket(ticket) {

    const bookingResult =
        document.getElementById("bookingResult");

    if (!bookingResult) {

        alert(
            `Demo booking confirmed.\n\nPNR: ${ticket.pnr}`
        );

        return;
    }


    bookingResult.innerHTML = `

        <div class="ticket-card">

            <div class="ticket-header">

                <div>
                    <h3>
                        AI Smart Train Assistant
                    </h3>

                    <p>
                        Digital Railway Ticket
                    </p>
                </div>

                <span class="demo-badge">
                    DEMO
                </span>

            </div>


            <div class="ticket-pnr">

                <span>PNR</span>

                <strong>
                    ${escapeHTML(ticket.pnr)}
                </strong>

            </div>


            <div class="ticket-grid">

                <div>
                    <small>Passenger</small>
                    <strong>
                        ${escapeHTML(ticket.passengerName)}
                    </strong>
                </div>

                <div>
                    <small>Age / Gender</small>
                    <strong>
                        ${escapeHTML(ticket.passengerAge)}
                        /
                        ${escapeHTML(ticket.passengerGender)}
                    </strong>
                </div>

                <div>
                    <small>Train</small>
                    <strong>
                        ${escapeHTML(ticket.trainNumber)}
                        -
                        ${escapeHTML(ticket.trainName)}
                    </strong>
                </div>

                <div>
                    <small>Class</small>
                    <strong>
                        ${escapeHTML(
                            getClassDisplayName(
                                ticket.travelClass
                            )
                        )}
                    </strong>
                </div>

                <div>
                    <small>From</small>
                    <strong>
                        ${escapeHTML(ticket.source)}
                    </strong>
                </div>

                <div>
                    <small>To</small>
                    <strong>
                        ${escapeHTML(ticket.destination)}
                    </strong>
                </div>

                <div>
                    <small>Journey Date</small>
                    <strong>
                        ${escapeHTML(ticket.journeyDate)}
                    </strong>
                </div>

                <div>
                    <small>Fare</small>
                    <strong>
                        ₹${escapeHTML(ticket.fare)}
                    </strong>
                </div>

            </div>


            <p class="demo-note">
                This is a demonstration ticket generated by
                the AI Smart Train Assistant project.
                It is not a real railway reservation.
            </p>


            <div class="ticket-actions">

                <button
                    type="button"
                    class="button"
                    id="downloadTicketButton"
                >
                    Download Ticket PDF
                </button>

            </div>

        </div>
    `;


    const downloadButton =
        document.getElementById(
            "downloadTicketButton"
        );

    if (downloadButton) {

        downloadButton.addEventListener(
            "click",
            function () {
                downloadTicketPDF(ticket);
            }
        );
    }
}

function downloadTicketPDF(ticket) {

    if (!ticket) {
        alert("No ticket is available.");
        return;
    }

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        alert("Please allow pop-ups in your browser to download the ticket.");
        return;
    }

    const className =
        getClassDisplayName(ticket.travelClass);

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>AI Smart Train Assistant - Digital Ticket</title>

            <style>
                body {
                    font-family: Arial, sans-serif;
                    background: #f4f7fb;
                    margin: 0;
                    padding: 30px;
                }

                .ticket {
                    max-width: 800px;
                    margin: auto;
                    background: white;
                    border: 1px solid #d9e0ea;
                    border-radius: 12px;
                    padding: 30px;
                }

                .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    border-bottom: 2px solid #0756a8;
                    padding-bottom: 15px;
                }

                .header h1 {
                    margin: 0;
                    color: #0756a8;
                    font-size: 24px;
                }

                .header p {
                    margin: 6px 0 0;
                    color: #555;
                }

                .demo {
                    background: #fff3cd;
                    color: #856404;
                    padding: 7px 12px;
                    border-radius: 6px;
                    font-weight: bold;
                    font-size: 13px;
                }

                .pnr {
                    text-align: center;
                    margin: 25px 0;
                    padding: 18px;
                    background: #f1f6fc;
                    border-radius: 10px;
                }

                .pnr span {
                    display: block;
                    color: #666;
                    font-size: 13px;
                }

                .pnr strong {
                    display: block;
                    color: #0756a8;
                    font-size: 28px;
                    margin-top: 5px;
                    letter-spacing: 2px;
                }

                .route {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 20px;
                    background: #f8fafc;
                    border-radius: 10px;
                    margin-bottom: 20px;
                }

                .station {
                    width: 42%;
                }

                .station strong {
                    display: block;
                    font-size: 19px;
                    color: #222;
                }

                .station small {
                    display: block;
                    margin-top: 6px;
                    color: #666;
                }

                .arrow {
                    font-size: 25px;
                    color: #0756a8;
                    font-weight: bold;
                }

                .details {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 15px;
                    margin-top: 20px;
                }

                .detail {
                    border: 1px solid #e0e5ec;
                    border-radius: 8px;
                    padding: 13px;
                }

                .detail span {
                    display: block;
                    color: #777;
                    font-size: 12px;
                    margin-bottom: 5px;
                }

                .detail strong {
                    color: #222;
                }

                .notice {
                    margin-top: 25px;
                    padding: 15px;
                    background: #fff8e8;
                    border-left: 4px solid #f0ad4e;
                    color: #555;
                    font-size: 13px;
                    line-height: 1.5;
                }

                .footer {
                    text-align: center;
                    margin-top: 25px;
                    color: #777;
                    font-size: 12px;
                }

                @media print {
                    body {
                        background: white;
                        padding: 0;
                    }

                    .ticket {
                        border: none;
                    }
                }
            </style>
        </head>

        <body>

            <div class="ticket">

                <div class="header">

                    <div>
                        <h1>AI Smart Train Assistant</h1>
                        <p>Digital Railway Ticket</p>
                    </div>

                    <div class="demo">
                        DEMO TICKET
                    </div>

                </div>


                <div class="pnr">

                    <span>PNR NUMBER</span>

                    <strong>
                        ${escapeHTML(ticket.pnr)}
                    </strong>

                </div>


                <div class="route">

                    <div class="station">

                        <strong>
                            ${escapeHTML(ticket.source)}
                        </strong>

                        <small>
                           Departure:
    ${escapeHTML(
        selectedTrain && selectedTrain.departure
            ? selectedTrain.departure
            : "N/A"
    )}
                        </small>

                    </div>


                    <div class="arrow">
                        →
                    </div>


                    <div class="station">

                        <strong>
                            ${escapeHTML(ticket.destination)}
                        </strong>

                        <small>
                        Arrival:
    ${escapeHTML(
        selectedTrain && selectedTrain.arrival
            ? selectedTrain.arrival
            : "N/A"
    )}
                        </small>

                    </div>

                </div>


                <div class="details">

                    <div class="detail">
                        <span>Passenger Name</span>
                        <strong>
                            ${escapeHTML(ticket.passengerName)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Age / Gender</span>
                        <strong>
                            ${escapeHTML(ticket.passengerAge)}
                            /
                            ${escapeHTML(ticket.passengerGender)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Train Number</span>
                        <strong>
                            ${escapeHTML(ticket.trainNumber)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Train Name</span>
                        <strong>
                            ${escapeHTML(ticket.trainName)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Journey Date</span>
                        <strong>
                            ${escapeHTML(ticket.journeyDate)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Travel Class</span>
                        <strong>
                            ${escapeHTML(className)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Fare</span>
                        <strong>
                            ₹${escapeHTML(ticket.fare)}
                        </strong>
                    </div>

                    <div class="detail">
                        <span>Status</span>
                        <strong>
                            CONFIRMED - DEMO
                        </strong>
                    </div>

                </div>


                <div class="notice">

                    This ticket is generated for demonstration
                    purposes by the AI Smart Train Assistant
                    academic project. It is not a real railway
                    reservation and does not represent a real-time
                    Indian Railways booking.

                </div>


                <div class="footer">

                    AI Smart Train Assistant |
                    Academic Mini Project

                </div>

            </div>

            <script>
                window.onload = function () {
                    window.print();
                };
            <\/script>

        </body>
        </html>
    `);

    printWindow.document.close();
}



function createStationAutocomplete() {

    const sourceInput =
        document.getElementById("source");

    const destinationInput =
        document.getElementById("destination");

    const plannerStartInput =
        document.getElementById("plannerStart");


    const stations = new Set();


    trains.forEach(train => {

        if (train.source) {
            stations.add(String(train.source).trim());
        }

        if (train.destination) {
            stations.add(String(train.destination).trim());
        }

        if (Array.isArray(train.intermediateStations)) {

            train.intermediateStations.forEach(station => {

                if (station) {
                    stations.add(String(station).trim());
                }

            });
        }

        if (Array.isArray(train.stations)) {

            train.stations.forEach(station => {

                if (typeof station === "string") {
                    stations.add(station.trim());
                }

                if (
                    typeof station === "object" &&
                    station.name
                ) {
                    stations.add(
                        String(station.name).trim()
                    );
                }

            });
        }

        if (Array.isArray(train.route)) {

            train.route.forEach(station => {

                if (typeof station === "string") {
                    stations.add(station.trim());
                }

                if (
                    typeof station === "object" &&
                    station.name
                ) {
                    stations.add(
                        String(station.name).trim()
                    );
                }

            });
        }

    });


    const stationList =
        Array.from(stations)
            .filter(Boolean)
            .sort((a, b) =>
                a.localeCompare(b)
            );


    setupAutocomplete(
        sourceInput,
        stationList
    );

    setupAutocomplete(
        destinationInput,
        stationList
    );

    setupAutocomplete(
        plannerStartInput,
        stationList
    );
}



function setupAutocomplete(input, stations) {

    if (!input) {
        return;
    }


    const wrapper =
        document.createElement("div");

    wrapper.className =
        "autocomplete-wrapper";


    input.parentNode.insertBefore(
        wrapper,
        input
    );

    wrapper.appendChild(input);


    const dropdown =
        document.createElement("div");

    dropdown.className =
        "station-autocomplete";

    dropdown.style.display =
        "none";

    wrapper.appendChild(dropdown);


    function showSuggestions() {

        const value =
            input.value.trim().toLowerCase();


        if (!value) {

            dropdown.innerHTML = "";

            dropdown.style.display =
                "none";

            return;
        }


        const matches =
            stations
                .filter(station =>
                    station
                        .toLowerCase()
                        .includes(value)
                )
                .slice(0, 12);


        if (!matches.length) {

            dropdown.innerHTML = `
                <div class="autocomplete-empty">
                    No matching station found
                </div>
            `;

            dropdown.style.display =
                "block";

            return;
        }


        dropdown.innerHTML =
            matches
                .map(station => `
                    <div
                        class="autocomplete-item"
                        data-station="${escapeHTML(station)}"
                    >
                        ${escapeHTML(station)}
                    </div>
                `)
                .join("");


        dropdown.style.display =
            "block";


        dropdown
            .querySelectorAll(".autocomplete-item")
            .forEach(item => {

                item.addEventListener(
                    "click",
                    function () {

                        input.value =
                            this.getAttribute(
                                "data-station"
                            );

                        dropdown.style.display =
                            "none";

                    }
                );

            });
    }


    input.addEventListener(
        "input",
        showSuggestions
    );


    input.addEventListener(
        "focus",
        function () {

            if (input.value.trim()) {
                showSuggestions();
            }

        }
    );


    document.addEventListener(
        "click",
        function (event) {

            if (!wrapper.contains(event.target)) {

                dropdown.style.display =
                    "none";
            }

        }
    );
}



const checkPnrButton =
    document.getElementById("checkPnrButton");

if (checkPnrButton) {

    checkPnrButton.addEventListener(
        "click",
        checkPNR
    );
}


async function checkPNR() {

    const pnrInput =
        document.getElementById("pnrInput");

    const pnrResult =
        document.getElementById("pnrResult");


    if (!pnrInput || !pnrResult) {
        return;
    }


    const pnr =
        pnrInput.value.trim();


    if (!pnr) {

        alert("Please enter a PNR number.");

        return;
    }


    pnrResult.innerHTML = `
        <div class="no-results">
            <p>Checking PNR status...</p>
        </div>
    `;


    try {

        const response =
            await fetch(
                `${API_BASE}/api/bookings/pnr/${encodeURIComponent(pnr)}`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );


        const data =
            await response.json();


        if (!response.ok || !data.success || !data.booking) {

            pnrResult.innerHTML = `
                <div class="no-results">

                    <h3>PNR Not Found</h3>

                    <p>
                        No booking was found for PNR
                        <strong>${escapeHTML(pnr)}</strong>.
                    </p>

                    <p>
                        Please check the PNR number and try again.
                    </p>

                </div>
            `;

            return;
        }


        const booking =
            data.booking;


        pnrResult.innerHTML = `

            <div class="pnr-card">

                <div class="pnr-card-header">

                    <h3>
                        PNR Status
                    </h3>

                    <span class="demo-badge">
                        DEMO
                    </span>

                </div>


                <div class="pnr-number">

                    <span>PNR</span>

                    <strong>
                        ${escapeHTML(
                            booking.pnr || "-"
                        )}
                    </strong>

                </div>


                <div class="pnr-details">

                    <p>
                        <strong>Passenger Name:</strong>
                        ${escapeHTML(
                            booking.passenger_name || "-"
                        )}
                    </p>


                    <p>
                        <strong>Age:</strong>
                        ${escapeHTML(
                            String(
                                booking.passenger_age || "-"
                            )
                        )}
                    </p>


                    <p>
                        <strong>Gender:</strong>
                        ${escapeHTML(
                            booking.passenger_gender || "-"
                        )}
                    </p>


                    <p>
                        <strong>Mobile:</strong>
                        ${escapeHTML(
                            booking.passenger_mobile || "-"
                        )}
                    </p>


                    <p>
                        <strong>Train:</strong>
                        ${escapeHTML(
                            booking.train_name || "-"
                        )}
                    </p>


                    <p>
                        <strong>Train Number:</strong>
                        ${escapeHTML(
                            booking.train_number || "-"
                        )}
                    </p>


                    <p>
                        <strong>From:</strong>
                        ${escapeHTML(
                            booking.source || "-"
                        )}
                    </p>


                    <p>
                        <strong>To:</strong>
                        ${escapeHTML(
                            booking.destination || "-"
                        )}
                    </p>


                    <p>
                        <strong>Journey Date:</strong>
                        ${escapeHTML(
                            booking.journey_date || "-"
                        )}
                    </p>


                    <p>
                        <strong>Travel Class:</strong>
                        ${escapeHTML(
                            getClassDisplayName(
                                booking.travel_class
                            )
                        )}
                    </p>


                    <p>
                        <strong>Fare:</strong>
                        ₹${escapeHTML(
                            String(
                                booking.fare ?? "Not available"
                            )
                        )}
                    </p>


                    <p>
                        <strong>Status:</strong>

                        <span class="pnr-confirmed-status">
                            ${escapeHTML(
                                booking.status ||
                                "CONFIRMED - DEMO"
                            )}
                        </span>

                    </p>


                    <p>
                        <strong>Booked At:</strong>
                        ${escapeHTML(
                            booking.booked_at || "-"
                        )}
                    </p>

                </div>

            </div>
        `;


    } catch (error) {

        console.error(
            "PNR status error:",
            error
        );


        pnrResult.innerHTML = `
            <div class="error-message">

                <h3>Unable to Check PNR</h3>

                <p>
                    The server could not be reached.
                    Please make sure the backend is running.
                </p>

            </div>
        `;

    }

}



const chatButton =
    document.getElementById("chatButton");

if (chatButton) {

    chatButton.addEventListener(
        "click",
        sendChatMessage
    );
}


async function sendChatMessage() {

    const messageInput =
        document.getElementById("chatMessage");

    const chatResponse =
        document.getElementById("chatResponse");


    if (!messageInput || !chatResponse) {
        return;
    }


    const message =
        messageInput.value.trim();


    if (!message) {

        alert("Please enter your question.");

        return;
    }


    chatResponse.innerHTML = `
        <div class="loading-message">
            AI Assistant is preparing your answer...
        </div>
    `;


    try {

        const response =
            await fetch(
                `${API_BASE}/api/chat`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "include",

                    body: JSON.stringify({
                        message
                    })
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.error ||
                "AI request failed"
            );
        }


        const aiText =
            data.reply ||
            data.response ||
            data.message ||
            "No AI response received.";


        chatResponse.innerHTML =
            formatAIResponse(aiText);


    } catch (error) {

        console.error(
            "Chatbot Error:",
            error
        );


        chatResponse.innerHTML = `
            <div class="error-message">

                <h3>
                    AI Assistant Temporarily Unavailable
                </h3>

                <p>
                    Please make sure the backend server
                    is running and try again.
                </p>

            </div>
        `;
    }
}

const plannerButton =
    document.getElementById("plannerButton");

if (plannerButton) {

    plannerButton.addEventListener(
        "click",
        generateTravelPlan
    );
}


async function generateTravelPlan() {

    const destination =
        document.getElementById("plannerDestination")?.value.trim();

    const startingStation =
        document.getElementById("plannerStart")?.value.trim();

    const days =
        document.getElementById("plannerDays")?.value;

    const budget =
        document.getElementById("plannerBudget")?.value;

    const passengers =
        document.getElementById("plannerPassengers")?.value;

    const plannerResult =
        document.getElementById("plannerResult");


    if (!plannerResult) {
        return;
    }


    if (!destination) {

        alert("Please enter your destination.");

        return;
    }


    if (!days || Number(days) < 1) {

        alert("Please enter a valid number of days.");

        return;
    }


    if (!budget || Number(budget) < 1) {

        alert("Please enter your budget.");

        return;
    }


    if (!passengers || Number(passengers) < 1) {

        alert("Please enter the number of passengers.");

        return;
    }


    plannerResult.innerHTML = `
        <div class="loading-message">
            AI Travel Planner is preparing your personalized journey plan...
        </div>
    `;


    const prompt = `
Create a professional travel plan for the following passenger.

Starting Station: ${startingStation || "Not specified"}
Destination: ${destination}
Number of Days: ${days}
Budget: ₹${budget}
Number of Passengers: ${passengers}

Prepare a practical railway travel plan.

Include:

1. Journey overview
2. Suggested railway travel approach
3. Day-by-day travel plan
4. Places to visit
5. Food suggestions
6. Approximate budget allocation
7. Local transportation suggestions
8. Packing suggestions
9. Important travel tips
10. Safety and passenger guidance

Important instructions:

Use plain professional text only.

Do not use Markdown.

Do not use #, ## or ###.

Do not use asterisks.

Do not use Markdown bullet points.

Use simple headings and numbered points.

Keep the answer clear and easy to read.

Do not invent exact train numbers, train timings, fares or real-time availability.

If railway information is needed, clearly describe it as a demo or general suggestion.

Keep the plan within the passenger's stated budget as much as reasonably possible.

This is an academic demonstration website, not a real-time railway booking system.
`;


    try {

        const response =
            await fetch(
                `${API_BASE}/api/chat`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "include",

                    body: JSON.stringify({
                        message: prompt
                    })
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.error ||
                "Travel planner request failed"
            );
        }


        const aiText =
            data.reply ||
            data.response ||
            data.message ||
            "No travel plan was generated.";


        plannerResult.innerHTML =
            formatAIResponse(aiText);


    } catch (error) {

        console.error(
            "Travel Planner Error:",
            error
        );


        plannerResult.innerHTML = `
            <div class="error-message">

                <h3>
                    Travel Planner Temporarily Unavailable
                </h3>

                <p>
                    Please make sure the backend server
                    is running and try again.
                </p>

            </div>
        `;
    }
}



const tourismButton =
    document.getElementById("tourismButton");

if (tourismButton) {

    tourismButton.addEventListener(
        "click",
        generateTourismRecommendations
    );
}


async function generateTourismRecommendations() {

    const destination =
        document.getElementById("tourismDestination")?.value.trim();

    const tourismType =
        document.getElementById("tourismType")?.value;

    const tourismDays =
        document.getElementById("tourismDays")?.value;

    const tourismBudget =
        document.getElementById("tourismBudget")?.value;

    const tourismResult =
        document.getElementById("tourismResult");


    if (!tourismResult) {
        return;
    }


    if (!destination) {

        alert("Please enter a tourism destination.");

        return;
    }


    tourismResult.innerHTML = `
        <div class="loading-message">
            AI is finding tourism recommendations...
        </div>
    `;


    try {

        const response =
            await fetch(
                `${API_BASE}/api/tourism`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "include",

                    body: JSON.stringify({
                        destination,
                        tourismType:
                            tourismType || "All",
                        days:
                            Number(tourismDays) || 1,
                        budget:
                            Number(tourismBudget) || 0
                    })
                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.error ||
                "Tourism request failed"
            );
        }


        const aiText =
            data.reply ||
            data.response ||
            data.message ||
            data.result ||
            "No tourism recommendations were generated.";


        tourismResult.innerHTML =
            formatAIResponse(aiText);


    } catch (error) {

        console.error(
            "Tourism Error:",
            error
        );


        tourismResult.innerHTML = `
            <div class="error-message">

                <h3>
                    Tourism Recommendation Temporarily Unavailable
                </h3>

                <p>
                    Please make sure the backend server
                    is running and try again.
                </p>

            </div>
        `;
    }
}



const logoutButton =
    document.getElementById("logoutButton");


if (logoutButton) {

    logoutButton.addEventListener(
        "click",
        async function () {

            try {

                const response =
                    await fetch(
                        `${API_BASE}/api/logout`,
                        {
                            method: "POST",

                            credentials: "include"
                        }
                    );


                const data =
                    await response.json();


                if (response.ok) {

                    localStorage.removeItem(
                        "demoTicket"
                    );

                    window.location.replace(
                        "login.html"
                    );

                } else {

                    alert(
                        data.error ||
                        "Logout failed."
                    );
                }


            } catch (error) {

                console.error(
                    "Logout Error:",
                    error
                );


                alert(
                    "Unable to connect to the backend. " +
                    "Please make sure the server is running."
                );
            }

        }
    );
}


const chatMessageInput =
    document.getElementById("chatMessage");


if (chatMessageInput) {

    chatMessageInput.addEventListener(
        "keydown",
        function (event) {

            if (
                event.key === "Enter" &&
                !event.shiftKey
            ) {

                event.preventDefault();

                sendChatMessage();
            }

        }
    );
}



const journeyDateInput =
    document.getElementById("journeyDate");


if (journeyDateInput) {

    const today =
        new Date().toISOString().split("T")[0];

    journeyDateInput.min = today;
}



const bookingJourneyDate =
    document.getElementById(
        "bookingJourneyDate"
    );


if (
    bookingJourneyDate &&
    journeyDateInput
) {

    journeyDateInput.addEventListener(
        "change",
        function () {

            bookingJourneyDate.value =
                journeyDateInput.value;
        }
    );
}



const bookingTravelClass =
    document.getElementById(
        "bookingTravelClass"
    );

const travelClassInput =
    document.getElementById(
        "travelClass"
    );


if (
    bookingTravelClass &&
    travelClassInput
) {

    travelClassInput.addEventListener(
        "change",
        function () {

            bookingTravelClass.value =
                travelClassInput.value;
        }
    );
}


function getSelectedTrain() {

    return selectedTrain;
}



function loadSavedTicket() {

    const savedTicket =
        localStorage.getItem("demoTicket");


    if (!savedTicket) {
        return;
    }


    try {

        const ticket =
            JSON.parse(savedTicket);


        const pnrResult =
            document.getElementById(
                "pnrResult"
            );


        if (
            pnrResult &&
            document.body.contains(pnrResult)
        ) {

            console.log(
                "Saved demo ticket available:",
                ticket.pnr
            );
        }


    } catch (error) {

        console.warn(
            "Saved ticket could not be loaded.",
            error
        );

    }
}


loadSavedTicket();



document
    .querySelectorAll('a[href^="#"]')
    .forEach(link => {

        link.addEventListener(
            "click",
            function (event) {

                const targetId =
                    this.getAttribute("href");


                if (
                    !targetId ||
                    targetId === "#"
                ) {
                    return;
                }


                const target =
                    document.querySelector(
                        targetId
                    );


                if (target) {

                    event.preventDefault();

                    target.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });

                }

            }
        );

    });



window.addEventListener(
    "error",
    function (event) {

        console.error(
            "Frontend Error:",
            event.error || event.message
        );

    }
);


console.log(
    "AI Smart Train Assistant frontend loaded successfully."
);

const trackTrainButton =
    document.getElementById("trackTrainButton");

if (trackTrainButton) {

    trackTrainButton.addEventListener(
        "click",
        function () {

            const trainNumber =
                document
                    .getElementById("trackingTrainNumber")
                    .value
                    .trim();

            const trackingResult =
                document.getElementById("trackingResult");

            if (!trainNumber) {

                trackingResult.innerHTML = `
                    <div class="tracking-error">
                        Please enter a train number.
                    </div>
                `;

                return;
            }

            const train =
                trains.find(
                    function (item) {
                        return String(item.trainNumber) === trainNumber;
                    }
                );

            if (!train) {

                trackingResult.innerHTML = `
                    <div class="tracking-error">
                        Train ${escapeHTML(trainNumber)}
                        was not found in the demo dataset.
                    </div>
                `;

                return;
            }

            const progress = 65;

            trackingResult.innerHTML = `

                <div class="tracking-card">

                    <div class="tracking-header">

                        <div>
                            <h3>
                                ${escapeHTML(
                                    train.trainName ||
                                    "Demo Express"
                                )}
                            </h3>

                            <p>
                                Train No:
                                ${escapeHTML(
                                    train.trainNumber
                                )}
                            </p>
                        </div>

                        <span class="demo-badge">
                            DEMO / SIMULATION
                        </span>

                    </div>


                    <div class="tracking-status">

                        <h4>
                            Current Status
                        </h4>

                        <p>
                            Train is currently running
                            on its demo journey.
                        </p>

                    </div>


                    <div class="tracking-route">

                        <div class="tracking-station">

                            <span class="station-label">
                                Previous Station
                            </span>

                            <strong>
                                ${escapeHTML(
                                    train.source ||
                                    "Starting Station"
                                )}
                            </strong>

                        </div>


                        <div class="tracking-progress">

                            <div class="progress-bar">

                                <div
                                    class="progress-fill"
                                    style="width: ${progress}%"
                                >
                                </div>

                            </div>

                            <span>
                                ${progress}% Journey Completed
                            </span>

                        </div>


                        <div class="tracking-station">

                            <span class="station-label">
                                Next Station
                            </span>

                            <strong>
                                ${escapeHTML(
                                    train.destination ||
                                    "Next Station"
                                )}
                            </strong>

                        </div>

                    </div>


                    <div class="tracking-details">

                        <div>
                            <span>Departure</span>
                            <strong>
                                ${escapeHTML(
                                    train.departure || "N/A"
                                )}
                            </strong>
                        </div>

                        <div>
                            <span>Expected Arrival</span>
                            <strong>
                                ${escapeHTML(
                                    train.arrival || "N/A"
                                )}
                            </strong>
                        </div>

                        <div>
                            <span>Running Status</span>
                            <strong>
                                ${escapeHTML(
                                    train.runningStatus ||
                                    "On Time"
                                )}
                            </strong>
                        </div>

                        <div>
                            <span>Distance</span>
                            <strong>
                                ${escapeHTML(
                                    String(
                                        train.distanceKm ||
                                        "N/A"
                                    )
                                )} km
                            </strong>
                        </div>

                    </div>


                    <div class="upcoming-stations">

                        <h4>
                            Journey Information
                        </h4>

                        <p>
                            ${escapeHTML(
                                train.source || "Source"
                            )}
                            →
                            ${escapeHTML(
                                train.destination ||
                                "Destination"
                            )}
                        </p>

                        <p>
                            Last Updated:
                            ${new Date().toLocaleString()}
                        </p>

                    </div>

                </div>
            `;
        }
    );
}

(function () {

    const WALLET_API = "http://127.0.0.1:5000";

    let selectedWalletAmount = 0;

    const walletBalanceElement =
        document.getElementById("walletBalance");

    const addMoneyButton =
        document.getElementById("addWalletMoneyButton");

    const walletMessage =
        document.getElementById("walletMessage");

    const walletTransactions =
        document.getElementById("walletTransactions");

    const walletAmountButtons =
        document.querySelectorAll(".wallet-amount-btn");



    function showWalletMessage(message, isError = false) {

        if (!walletMessage) return;

        walletMessage.textContent = message;

        walletMessage.style.color =
            isError ? "#b91c1c" : "#087443";
    }



    async function loadWalletBalance() {

        if (!walletBalanceElement) return;

        try {

            const response = await fetch(
                `${WALLET_API}/api/wallet`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok) {

                walletBalanceElement.textContent = "Login required";

                showWalletMessage(
                    data.message || "Please log in to view your wallet.",
                    true
                );

                return;
            }

            walletBalanceElement.textContent =
                Number(data.balance).toLocaleString(
                    "en-IN",
                    {
                        style: "currency",
                        currency: "INR",
                        minimumFractionDigits: 2
                    }
                );

            showWalletMessage("");

        } catch (error) {

            console.error("Wallet balance error:", error);

            walletBalanceElement.textContent = "Unavailable";

            showWalletMessage(
                "Unable to connect to the wallet server.",
                true
            );
        }
    }


    async function loadWalletTransactions() {

        if (!walletTransactions) return;

        try {

            const response = await fetch(
                `${WALLET_API}/api/wallet/transactions`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok) {

                walletTransactions.textContent =
                    "Log in to view your wallet transactions.";

                return;
            }

            const transactions = Array.isArray(data.transactions)
                ? data.transactions
                : [];

            if (transactions.length === 0) {

                walletTransactions.textContent =
                    "No wallet transactions yet.";

                return;
            }

            walletTransactions.innerHTML = "";

            transactions.forEach(function (transaction) {

                const item = document.createElement("div");

                item.className = "wallet-transaction-item";

                const details = document.createElement("div");

                const title = document.createElement("strong");

                title.textContent =
                    transaction.description ||
                    transaction.transaction_type ||
                    "Wallet Transaction";

                const date = document.createElement("p");

                date.textContent =
                    transaction.created_at || "";

                const transactionId = document.createElement("p");

                transactionId.textContent =
                    "Transaction ID: " +
                    transaction.transaction_id;

                details.append(title, date, transactionId);

                const amount = document.createElement("strong");

                const isCredit =
                    Number(transaction.amount) >= 0;

                amount.className = isCredit
                    ? "wallet-credit"
                    : "wallet-debit";

                amount.textContent =
                    `${isCredit ? "+" : "-"}₹${Math.abs(
                        Number(transaction.amount)
                    ).toLocaleString("en-IN")}`;

                item.append(details, amount);

                walletTransactions.appendChild(item);
            });

        } catch (error) {

            console.error(
                "Wallet transactions error:",
                error
            );

            walletTransactions.textContent =
                "Unable to load wallet transactions.";
        }
    }


    // ------------------------------------------------------------
    // SELECT DEMO MONEY AMOUNT
    // ------------------------------------------------------------

    walletAmountButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            selectedWalletAmount =
                Number(button.dataset.amount);

            walletAmountButtons.forEach(function (item) {
                item.classList.remove("selected");
            });

            button.classList.add("selected");

            showWalletMessage(
                `₹${selectedWalletAmount.toLocaleString("en-IN")} selected.`
            );
        });
    });



    if (addMoneyButton) {

        addMoneyButton.addEventListener(
            "click",
            async function () {

                if (!selectedWalletAmount) {

                    showWalletMessage(
                        "Please select an amount first.",
                        true
                    );

                    return;
                }

                addMoneyButton.disabled = true;

                showWalletMessage(
                    "Adding demo money..."
                );

                try {

                    const response = await fetch(
                        `${WALLET_API}/api/wallet/add-money`,
                        {
                            method: "POST",

                            headers: {
                                "Content-Type": "application/json"
                            },

                            credentials: "include",

                            body: JSON.stringify({
                                amount: selectedWalletAmount
                            })
                        }
                    );

                    const data = await response.json();

                    if (!response.ok) {

                        showWalletMessage(
                            data.message ||
                            "Unable to add demo money.",
                            true
                        );

                        return;
                    }

                    showWalletMessage(
                        `${data.message} Transaction ID: ${data.transactionId}`
                    );

                    selectedWalletAmount = 0;

                    walletAmountButtons.forEach(function (button) {
                        button.classList.remove("selected");
                    });

                    await loadWalletBalance();

                    await loadWalletTransactions();

                    showWalletMessage(
                        data.message +
                        " New balance: " +
                        Number(data.balance).toLocaleString(
                            "en-IN",
                            {
                                style: "currency",
                                currency: "INR"
                            }
                        )
                    );

                } catch (error) {

                    console.error(
                        "Add demo money error:",
                        error
                    );

                    showWalletMessage(
                        "Unable to connect to the server.",
                        true
                    );

                } finally {

                    addMoneyButton.disabled = false;
                }
            }
        );
    }



    async function initializeWallet() {

        await loadWalletBalance();

        await loadWalletTransactions();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeWallet
        );

    } else {

        initializeWallet();
    }

})();

(function () {

    const payNowButton =
        document.getElementById("payNowButton");

    const cancelPaymentButton =
        document.getElementById("cancelPaymentButton");

    const paymentMessage =
        document.getElementById("paymentMessage");

    const paymentMethodDetails =
        document.getElementById("paymentMethodDetails");

    if (!payNowButton) {
        console.warn("Pay Now button not found.");
        return;
    }

    // Display payment messages

    function showPaymentMessage(message, success = false) {

        paymentMessage.textContent = message;

        paymentMessage.style.color =
            success ? "green" : "red";

    }


    document.querySelectorAll(
        'input[name="paymentMethod"]'
    ).forEach(function (radio) {

        radio.addEventListener("change", function () {

            const method = this.value;

            if (method === "wallet") {

                paymentMethodDetails.textContent =
                    "Your ticket fare will be deducted from your demo wallet.";

            } else if (method === "upi") {

                paymentMethodDetails.textContent =
                    "DEMO UPI PAYMENT: Press Pay Now to simulate a successful UPI payment. No real UPI ID or payment is required.";

            } else if (method === "card") {

                paymentMethodDetails.textContent =
                    "DEMO CARD PAYMENT: Press Pay Now to simulate a card payment. Do not enter real card details.";

            } else if (method === "netbanking") {

                paymentMethodDetails.textContent =
                    "DEMO NET BANKING: Press Pay Now to simulate a banking payment. No real bank login is required.";

            }

            showPaymentMessage("");

        });

    });


    if (cancelPaymentButton) {

        cancelPaymentButton.addEventListener(
            "click",
            function () {

                const paymentSection =
                    document.getElementById("paymentSection");

                if (paymentSection) {
                    paymentSection.style.display = "none";
                }

                window.pendingDemoBooking = null;

                showPaymentMessage(
                    "Payment cancelled. No ticket was booked."
                );

                document.getElementById("booking")
                    ?.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });

            }
        );

    }


    payNowButton.addEventListener(
        "click",
        async function () {

            const booking = window.pendingDemoBooking;

            if (!booking) {

                showPaymentMessage(
                    "Booking details not found. Please select your train and enter passenger details again."
                );

                return;

            }

            const selectedMethod =
                document.querySelector(
                    'input[name="paymentMethod"]:checked'
                );

            if (!selectedMethod) {

                showPaymentMessage(
                    "Please select a payment method."
                );

                return;

            }

            const paymentMethod = selectedMethod.value;

            const fare = Number(booking.fare);

            if (!Number.isFinite(fare) || fare <= 0) {

                showPaymentMessage(
                    "Invalid ticket fare. Please check your train and travel class."
                );

                return;

            }

            const originalButtonText =
                payNowButton.textContent;

            payNowButton.disabled = true;
            payNowButton.textContent = "Processing Demo Payment...";

            try {


                if (
                    paymentMethod === "upi" ||
                    paymentMethod === "card" ||
                    paymentMethod === "netbanking"
                ) {

                    const accepted = window.confirm(
                        "DEMO PAYMENT ONLY\n\n" +
                        "This will simulate a successful " +
                        paymentMethod.toUpperCase() +
                        " payment of ₹" +
                        fare.toLocaleString("en-IN") +
                        ".\n\nNo real money will be transferred. Continue?"
                    );

                    if (!accepted) {

                        showPaymentMessage(
                            "Demo payment cancelled. No ticket was booked."
                        );

                        return;

                    }

                }

                showPaymentMessage(
                    "Processing your demo booking..."
                );


                const response = await fetch(
                    `${API_BASE}/api/bookings/create`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        credentials: "include",

                        body: JSON.stringify({
                            ...booking,
                            paymentMethod: paymentMethod
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {

                    throw new Error(
                        data.error ||
                        "Payment or booking failed."
                    );

                }


                const confirmedTicket = {
                    ...booking,
                    pnr: data.pnr,
                    fare: data.fare,
                    paymentMethod: data.paymentMethod,
                    status: data.status || "CONFIRMED - DEMO"
                };

                localStorage.setItem(
                    "demoTicket",
                    JSON.stringify(confirmedTicket)
                );

                window.pendingDemoBooking = null;

                if (typeof displayDemoTicket === "function") {

                    displayDemoTicket(confirmedTicket);

                } else {

                    document.getElementById(
                        "bookingResult"
                    ).textContent =
                        "Demo booking confirmed. PNR: " +
                        confirmedTicket.pnr;

                }


                try {

                    const walletResponse = await fetch(
                        `${API_BASE}/api/wallet`,
                        {
                            credentials: "include"
                        }
                    );

                    const walletData =
                        await walletResponse.json();

                    if (
                        walletResponse.ok &&
                        walletData.success
                    ) {

                        const walletBalanceElement =
                            document.getElementById("walletBalance");

                        if (walletBalanceElement) {

                            walletBalanceElement.textContent =
                                Number(walletData.balance)
                                    .toLocaleString("en-IN", {
                                        style: "currency",
                                        currency: "INR"
                                    });

                        }

                        const paymentWalletBalance =
                            document.getElementById(
                                "paymentWalletBalance"
                            );

                        if (paymentWalletBalance) {

                            paymentWalletBalance.textContent =
                                Number(walletData.balance)
                                    .toLocaleString("en-IN", {
                                        style: "currency",
                                        currency: "INR"
                                    });

                        }

                    }

                    const transactionResponse = await fetch(
                        `${API_BASE}/api/wallet/transactions`,
                        {
                            credentials: "include"
                        }
                    );

                    const transactionData =
                        await transactionResponse.json();

                    const transactionContainer =
                        document.getElementById("walletTransactions");

                    if (
                        transactionResponse.ok &&
                        transactionData.success &&
                        transactionContainer
                    ) {

                        transactionContainer.replaceChildren();

                        if (
                            transactionData.transactions.length === 0
                        ) {

                            transactionContainer.textContent =
                                "No wallet transactions yet.";

                        } else {

                            transactionData.transactions.forEach(
                                function (transaction) {

                                    const item =
                                        document.createElement("div");

                                    item.className =
                                        "wallet-transaction-item";

                                    const description =
                                        document.createElement("p");

                                    description.textContent =
                                        transaction.description ||
                                        transaction.transaction_type;

                                    const amount =
                                        document.createElement("strong");

                                    const prefix =
                                        transaction.transaction_type === "DEBIT"
                                            ? "- "
                                            : "+ ";

                                    amount.textContent =
                                        prefix +
                                        Number(transaction.amount)
                                            .toLocaleString("en-IN", {
                                                style: "currency",
                                                currency: "INR"
                                            });

                                    item.append(
                                        description,
                                        amount
                                    );

                                    transactionContainer.appendChild(item);

                                }
                            );

                        }

                    }

                } catch (walletError) {

                    console.warn(
                        "Could not refresh wallet display:",
                        walletError
                    );

                }

                showPaymentMessage(
                    "Demo payment successful! Your ticket has been confirmed. PNR: " +
                    confirmedTicket.pnr,
                    true
                );

                const paymentSection =
                    document.getElementById("paymentSection");

                if (paymentSection) {

                    paymentSection.style.display = "none";

                }

                document.getElementById("bookingResult")
                    ?.scrollIntoView({
                        behavior: "smooth",
                        block: "center"
                    });

            } catch (error) {

                console.error(
                    "Demo payment error:",
                    error
                );

                showPaymentMessage(
                    error.message ||
                    "Payment failed. No ticket was generated."
                );

            } finally {

                payNowButton.disabled = false;
                payNowButton.textContent = originalButtonText;

            }

        }
    );

})();
/* =========================================================
   MY BOOKINGS - UPCOMING, TODAY AND COMPLETED TICKETS
   ========================================================= */

(function () {

    const refreshButton = document.getElementById("refreshMyBookings");

    if (!refreshButton) {
        return;
    }

    const message = document.getElementById("myBookingsMessage");

    const upcomingContainer = document.getElementById("upcomingBookings");
    const todayContainer = document.getElementById("todayBookings");
    const completedContainer = document.getElementById("completedBookings");

    const upcomingCount = document.getElementById("upcomingCount");
    const todayCount = document.getElementById("todayCount");
    const completedCount = document.getElementById("completedCount");

    const tabs = document.querySelectorAll(".my-bookings-tab");

    let currentCategory = "upcoming";

    function getLocalDateString(date = new Date()) {

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = String(text);
        }

        return element;
    }


    function formatDate(dateValue) {

        if (!dateValue) {
            return "Not available";
        }

        const parts = String(dateValue).slice(0, 10).split("-");

        if (parts.length !== 3) {
            return String(dateValue);
        }

        return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }


    function addTicketDetail(card, label, value) {

        const row = createElement("p", "my-booking-detail");

        const labelElement = createElement("strong", "", `${label}: `);
        const valueElement = createElement(
            "span",
            "",
            value === undefined || value === null || value === ""
                ? "Not available"
                : value
        );

        row.append(labelElement, valueElement);
        card.appendChild(row);
    }


    function createTicketCard(booking) {

        const card = createElement("article", "my-booking-card");

        const heading = createElement(
            "h3",
            "my-booking-train-name",
            booking.train_name || "Train booking"
        );

        card.appendChild(heading);

        const pnr = createElement(
            "p",
            "my-booking-pnr",
            `PNR: ${booking.pnr || "Not available"}`
        );

        card.appendChild(pnr);

        addTicketDetail(
            card,
            "Train Number",
            booking.train_number
        );

        addTicketDetail(
            card,
            "Route",
            `${booking.source || "Unknown"} → ${booking.destination || "Unknown"}`
        );

        addTicketDetail(
            card,
            "Journey Date",
            formatDate(booking.journey_date)
        );

        addTicketDetail(
            card,
            "Travel Class",
            booking.travel_class
        );

        addTicketDetail(
            card,
            "Passenger",
            booking.passenger_name
        );

        addTicketDetail(
            card,
            "Passenger Age",
            booking.passenger_age
        );

        addTicketDetail(
            card,
            "Passenger Gender",
            booking.passenger_gender
        );

        addTicketDetail(
            card,
            "Fare",
            booking.fare !== undefined && booking.fare !== null
                ? `₹${booking.fare}`
                : "Not available"
        );

        addTicketDetail(
            card,
            "Booking Status",
            booking.status
        );

        addTicketDetail(
            card,
            "Booked On",
            booking.booked_at
                ? new Date(booking.booked_at).toLocaleString()
                : "Not available"
        );

        return card;
    }


    function displayBookings(bookings) {

        upcomingContainer.replaceChildren();
        todayContainer.replaceChildren();
        completedContainer.replaceChildren();

        const today = getLocalDateString();

        const upcoming = [];
        const todayBookings = [];
        const completed = [];

        bookings.forEach(function (booking) {

            const journeyDate = booking.journey_date
                ? String(booking.journey_date).slice(0, 10)
                : "";

            if (!journeyDate) {
                upcoming.push(booking);
            } else if (journeyDate < today) {
                completed.push(booking);
            } else if (journeyDate === today) {
                todayBookings.push(booking);
            } else {
                upcoming.push(booking);
            }

        });


        function renderCategory(container, categoryBookings, emptyText) {

            if (categoryBookings.length === 0) {

                container.appendChild(
                    createElement("p", "my-bookings-empty", emptyText)
                );

                return;
            }

            categoryBookings.forEach(function (booking) {

                container.appendChild(
                    createTicketCard(booking)
                );

            });

        }


        renderCategory(
            upcomingContainer,
            upcoming,
            "You have no upcoming tickets."
        );

        renderCategory(
            todayContainer,
            todayBookings,
            "You have no journeys scheduled for today."
        );

        renderCategory(
            completedContainer,
            completed,
            "You have no completed journeys yet."
        );


        upcomingCount.textContent = upcoming.length;
        todayCount.textContent = todayBookings.length;
        completedCount.textContent = completed.length;

        message.textContent =
            `Found ${bookings.length} booking(s) in your account.`;

        showCategory(currentCategory);
    }


    function showCategory(category) {

        currentCategory = category;

        upcomingContainer.style.display =
            category === "upcoming" ? "grid" : "none";

        todayContainer.style.display =
            category === "today" ? "grid" : "none";

        completedContainer.style.display =
            category === "completed" ? "grid" : "none";

        tabs.forEach(function (tab) {

            const isActive =
                tab.dataset.bookingCategory === category;

            tab.classList.toggle("active", isActive);

        });
    }


    async function loadMyBookings() {

        message.textContent = "Loading your bookings...";

        refreshButton.disabled = true;

        try {

            const response = await fetch(
                `${API_BASE}/api/bookings`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok) {

                throw new Error(
                    data.error || "Unable to load your bookings."
                );

            }

            if (!Array.isArray(data.bookings)) {

                throw new Error(
                    "The server did not return a valid bookings list."
                );

            }

            displayBookings(data.bookings);

        } catch (error) {

            console.error("My Bookings error:", error);

            message.textContent = error.message ||
                "Unable to load your bookings. Please try again.";

        } finally {

            refreshButton.disabled = false;

        }
    }


    tabs.forEach(function (tab) {

        tab.addEventListener("click", function () {

            showCategory(tab.dataset.bookingCategory);

        });

    });


    refreshButton.addEventListener("click", loadMyBookings);


    document.querySelectorAll('a[href="#myBookings"]').forEach(function (link) {

        link.addEventListener("click", loadMyBookings);

    });

    if (window.location.hash === "#myBookings") {
        loadMyBookings();
    }

})();
