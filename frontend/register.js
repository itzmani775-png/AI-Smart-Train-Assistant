const registerForm =
    document.getElementById("registerForm");

const registerMessage =
    document.getElementById("registerMessage");


registerForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();


        const name =
            document.getElementById(
                "registerName"
            ).value.trim();


        const email =
            document.getElementById(
                "registerEmail"
            ).value.trim();


        const phone =
            document.getElementById(
                "registerPhone"
            ).value.trim();


        const password =
            document.getElementById(
                "registerPassword"
            ).value;


        const confirmPassword =
            document.getElementById(
                "confirmPassword"
            ).value;



        if (
            password !== confirmPassword
        ) {

            registerMessage.textContent =
                "Passwords do not match.";

            return;
        }


        if (
            password.length < 6
        ) {

            registerMessage.textContent =
                "Password must contain at least 6 characters.";

            return;
        }


        registerMessage.textContent =
            "Creating your account...";


        try {

            const response =
                await fetch(
                  "https://ai-smart-train-assistant.onrender.com/api/register",
                    {

                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        credentials: "include",

                        body: JSON.stringify({

                            name: name,

                            email: email,

                            password: password,

                            phone: phone

                        })

                    }
                );


            const data =
                await response.json();


            if (!response.ok) {

                registerMessage.textContent =
                    data.error ||
                    "Registration failed.";

                return;
            }


            registerMessage.textContent =
                "Account created successfully! Redirecting to login...";


            setTimeout(
                function () {

                    window.location.href =
                        "login.html";

                },
                1200
            );


        } catch (error) {

            console.error(
                "Registration Error:",
                error
            );


            registerMessage.textContent =
                "Unable to connect to the backend. Make sure the server is running.";

        }

    }
);
