// LaundryDesk — protected page session guard
(() => {
    const isNestedPage = /\/pages\//.test(window.location.pathname);
    const loginUrl = isNestedPage ? "../login.html" : "login.html";

    // Keep protected content hidden until Supabase confirms the session.
    document.documentElement.style.visibility = "hidden";

    const redirectToLogin = () => {
        window.location.replace(loginUrl);
    };

    if (typeof db === "undefined" || !db?.auth) {
        redirectToLogin();
        return;
    }

    // Redirect immediately if there is no valid signed-in session.
    db.auth.getSession()
        .then(({ data, error }) => {
            if (error || !data?.session) {
                redirectToLogin();
                return;
            }

            document.documentElement.style.visibility = "visible";
        })
        .catch(redirectToLogin);

    // Also redirect if the user signs out while this page is open.
    db.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
            redirectToLogin();
        }
    });
})();
