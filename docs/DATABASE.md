# Database

Prisma migrations under apps/api/prisma/migrations own the application schema. Apply to a dedicated development database before integration testing. Use a Neon development branch with a server-only runtime role. Application tables live in the allegedly schema.

Migration 202612270001_workspace creates User and Gist in the allegedly schema with unique identity and username constraints, a cascading ownership foreign key and an owner/update-time index. A gist currently stores draft metadata only. The user profile stores onboarding preferences. Future migration work adds assets and stable story versions.

Migration 202612270002_receipts adds Asset. Migration 202612270003_story_documents adds brief, document, slideCount and revision to Gist, plus AssetReference. Migration 202612270004_private_sharing adds StoryVersion, Invitation, GuestSession and Gist.publishedId. Migration 202612270005_social adds PollVote, Reaction, Comment and the GuestSession name. Migration 202612270006_editor adds Gist.edited. Migration 202612270007_receipt_edits adds Asset.staleKey, a replaced file still awaiting deletion. AssetReference covers the answers, the draft and the published version.

Migration 202612270011_replies adds Comment.parentId, which deletes replies with their comment, and makes Comment.sessionId optional. A comment without a session was written by the creator.

Migration 202612270012_close_account adds ClosedAccount, a hash of each deleted sign-in, and Leftover, files of deleted accounts that storage has not confirmed deleting.

Migration 202612270013_agreement adds User.agreedAt, when the person said they are 18 or over and accepted the terms.

Migration 202612270014_cases adds CaseFile, CaseMember, Clue, ClueString and CaseMessage. The owner is also a member. Clues and messages go with their author's account, a clue goes with its file, and strings go with either clue.

Migration 202612270015_moderation adds Report, AdminAction, User.suspendedAt and suspendedReason, and Gist.removedAt and removedReason. It only adds, so the previous API keeps working after it runs. Deleting a story keeps its reports without the tie. AdminAction holds plain IDs and is only ever added to.

Migration 202612280001_push adds PushDevice, one row per browser that asked for notifications. It goes with the account. It only adds, so the previous API keeps working after it runs.

Migration 202612290002_board_links adds CaseFile.viewHash, the hash of the current viewing link. It only adds, so the previous API keeps working after it runs.

Migration 202612290003_board_views adds CaseFile.viewCount, how often the current viewing link was opened. It only adds, so the previous API keeps working after it runs.

Migration 202612290004_leaks adds Invitation.watermark, off for existing links, and Report.place, code and guestId for leaks. It only adds, so the previous API keeps working after it runs. Deleting a guest session keeps the report without the tie.
