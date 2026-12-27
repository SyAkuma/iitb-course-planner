# IIT Bombay course planner, Spring 2026-27

Finds clash-free timetables for the slots and credits you have left.

**Open it:** https://syakuma.github.io/iitb-course-planner/

- Choose your department, compulsory courses, interests and credits.
- See each course's tag: Advanced, Interdisciplinary STEM or HASMED. Advanced courses are offered only from your own department.
- Pick a course in any slot, and keep as many backups as you like.
- See prerequisites and past grading for each course.

**Course stats:** https://syakuma.github.io/iitb-course-planner/stats.html

- Filter courses by slot, tag, department, class times, grading, credits and more.
- See each course's grade breakdown, its average by semester and by prof, and every past run.

What you enter stays in your browser. The site counts visits and which buttons get used, without cookies, through GoatCounter.

**Unofficial.** This is not run by IIT Bombay. Check everything on ASC before you register.

## Data

Courses and past grades come from https://nirraaav.github.io/asc/. Prerequisites come from ASC's prerequisite file.

## Build it yourself

`index.html` and `stats.html` are generated from `src/`. To rebuild them, save ASC's prerequisite spreadsheet as `data/Prerequisite.xlsx` (it isn't in this repo), then run:

    python build.py            # downloads the course data the first time
    python build.py --refresh  # downloads the latest course data
    node src/test_engine.js    # tests the optimiser
