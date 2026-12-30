import React, { useState } from 'react';
import { Box, Paper, Typography, Grid } from '@mui/material';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { format } from 'date-fns';

const Calendar = () => {
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [events, setEvents] = useState([
        {
            id: 1,
            title: 'Math Class',
            date: new Date(2024, 2, 15),
            time: '09:00 AM',
            type: 'class'
        },
        {
            id: 2,
            title: 'Parent Meeting',
            date: new Date(2024, 2, 16),
            time: '02:00 PM',
            type: 'meeting'
        },
        {
            id: 3,
            title: 'Exam Week',
            date: new Date(2024, 2, 20),
            time: 'All Day',
            type: 'exam'
        }
    ]);

    const getEventsForDate = (date) => {
        return events.filter(event =>
            format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd')
        );
    };

    const getEventColor = (type) => {
        switch (type) {
            case 'class':
                return 'var(--org-primary, #4F46E5)';
            case 'meeting':
                return '#2e7d32';
            case 'exam':
                return '#d32f2f';
            default:
                return '#757575';
        }
    };

    return (
        <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Box sx={{ p: 3 }}>
                <Typography variant="h4" gutterBottom>
                    Calendar
                </Typography>
                <Grid container spacing={3}>
                    <Grid item xs={12} md={8}>
                        <Paper sx={{ p: 2 }}>
                            <DateCalendar
                                value={selectedDate}
                                onChange={(newDate) => setSelectedDate(newDate)}
                                sx={{
                                    width: '100%',
                                    '& .MuiPickersDay-root.Mui-selected': {
                                        backgroundColor: 'var(--org-primary, #4F46E5)',
                                        '&:hover': {
                                            backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                        },
                                    },
                                }}
                            />
                        </Paper>
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Paper sx={{ p: 2, height: '100%' }}>
                            <Typography variant="h6" gutterBottom>
                                Events for {format(selectedDate, 'MMMM d, yyyy')}
                            </Typography>
                            <Box sx={{ mt: 2 }}>
                                {getEventsForDate(selectedDate).length > 0 ? (
                                    getEventsForDate(selectedDate).map((event) => (
                                        <Box
                                            key={event.id}
                                            sx={{
                                                p: 2,
                                                mb: 2,
                                                borderRadius: 1,
                                                backgroundColor: getEventColor(event.type),
                                                color: 'white',
                                            }}
                                        >
                                            <Typography variant="subtitle1">
                                                {event.title}
                                            </Typography>
                                            <Typography variant="body2">
                                                Time: {event.time}
                                            </Typography>
                                        </Box>
                                    ))
                                ) : (
                                    <Typography variant="body1" color="text.secondary">
                                        No events scheduled for this date
                                    </Typography>
                                )}
                            </Box>
                        </Paper>
                    </Grid>
                </Grid>
            </Box>
        </LocalizationProvider>
    );
};

export default Calendar; 