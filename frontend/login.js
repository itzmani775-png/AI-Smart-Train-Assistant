const API_BASE = "https://ai-smart-train-assistant.onrender.com";
const loginForm =
    document.getElementById("loginForm");

const loginMessage =
    document.getElementById("loginMessage");


if (loginForm) {

    loginForm.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();


            const email =
                document.getElementById(
                    "loginEmail"
                ).value.trim();


            const password =
                document.getElementById(
                    "loginPassword"
                ).value;


            if (!email || !password) {

                loginMessage.textContent =
                    "Please enter your email and password.";

                return;
            }


            loginMessage.textContent =
                "Logging in...";


            try {

                const response =
                    await fetch(
                        `${API_BASE}/api/login`,
                        {
                            method: "POST",

                            headers: {
                                "Content-Type":
                                    "application/json"
                            },

                            credentials: "include",

                            body: JSON.stringify({
                                email: email,
                                password: password
                            })
                        }
                    );


                const data =
                    await response.json();


                if (!response.ok) {

                    loginMessage.textContent =
                        data.error ||
                        "Login failed.";

                    return;
                }


                loginMessage.textContent =
                    "Login successful. Opening website...";


                /*
                 * Wait briefly so the browser can
                 * store the login session cookie.
                 */
                setTimeout(
                    function () {

                        window.location.replace(
                            "index.html"
                        );

                    },
                    500
                );

            } catch (error) {

                console.error(
                    "Login Error:",
                    error
                );


                loginMessage.textContent =
                    "Unable to connect to the backend. " +
                    "Make sure the server is running.";
            }

        }
    );

}
