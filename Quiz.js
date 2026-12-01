function getMonthName(monthId) {
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    if (monthId > 0 && monthId < 13) {
        return months[monthId - 1];
    } else {
        return "Invalid Month";
    }
}

module.exports = getMonthName;