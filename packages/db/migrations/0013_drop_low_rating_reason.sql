-- Low ratings no longer hold a review. Drop the reason from reviews that were held for it, so
-- moderators see only the reasons that still exist. Those reviews stay pending: they skipped
-- the contextual model, so a moderator decides on them.
UPDATE `reviews`
SET `pending_reasons` = (
  SELECT json_group_array(`value`) FROM json_each(`reviews`.`pending_reasons`) WHERE `value` != 'low-rating'
)
WHERE EXISTS (SELECT 1 FROM json_each(`reviews`.`pending_reasons`) WHERE `value` = 'low-rating');
