CREATE TABLE nomination_ballots (
    event_id TEXT NOT NULL,
    telegram_id TEXT NOT NULL,
    votes TEXT NOT NULL CHECK (JSON_VALID(votes)),
    PRIMARY KEY (event_id, telegram_id)
);

CREATE VIEW nomination_results AS
SELECT
    b.event_id,
    JSON_EXTRACT(j.value, '$.id') AS nomination,
    JSON_EXTRACT(j.value, '$.kind') AS kind,
    JSON_EXTRACT(j.value, '$.value') AS choice,
    COUNT(*) AS total
FROM
    nomination_ballots AS b,
    JSON_EACH(b.votes) AS j
GROUP BY
    b.event_id,
    nomination,
    kind,
    choice;
