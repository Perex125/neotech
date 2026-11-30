function getMonthName(number) {
    const months = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
    ];

    if (typeof number === "number" && number >= 1 && number <= 12 && Number.isInteger(number)) {
        return months[number - 1];
    } else {
        return "Invalid Month";
    }
}

module.exports = getMonthName;