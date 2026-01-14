ThePrimeagen.com
------------
the site of theprimeagen where users can submit content.

# Basic Requirements
* There should be tests for every piece of business logic
* Must have the strictest typescript settings
* eslint should be included
* prettier format with 2 space

# Basic Information
This is the total information that is stored and interacted with on the website

## Site Map
* /top - top content
* /recent - most recent content
* /accepted - accepted posts, sorted by most recent
* /rejected - rejected posts, sorted by most recent
* /content/{id} - content specifically of {id}
* /user - Displays user stats

## Content
* A piece of content is either a twitter or youtube id
* A title
* who posted
* associated comments
* like and dislike count
* status:
  * none, rejected, accepted

## User
* twitch id or youtube id
* their membership status
  * twitch prime, t1, t2, or t3
  * youtube membership status
  * when expires
* their DisplayName
* their profile icon link
* Prime Points (PPs)
* Accepted Posts
* Rejected Posts
* Total Posts

## Comments
* Author
* text
* likes / dislikes
* you cannot reply to comments, just a list of comments.
* what post is comment related to
* when it was made

## Storage
* D1 cloudflare

## Serving
* Worker serving static pages

# Front End
## Login
* the site should have a twitch/youtube login in the top right corner
* if the user is already logged in, then it should be their twitch icon + name
* if they are logged in AND they are subscribed to ThePrimeagen, then they should have a sub badge
* Twitch: The sub badge should be different for Prime, T1, T2, and T3
* Youtube: if they are members, a membership badge, and their youtube icon / name
* if logged and you click on the name / icon dropdown menu
  * Profile
  * Logout

## Navigation
* latest content posts
  * these are "none" status content
* top content posts
  * highest posts with (likes - dislikes)
  * these are "none" status content
* accepted posts
  * these are "accepted" status content
* rejected posts
  * these are "rejected" status content
  * only visible to "ThePrimeagen" or moderators / vips

## Main Content Area
* The list of ordered content based on the navigation
* The content should have its embedded tweet / youtube visible
* thumbs up and down should be viewable counts and clickable
* there should be the number of comments visible, but not hte comments themselves.
* If ThePrimeagen is logged in, there is a drop down to select the status of accepted / rejected / none
* If ThePrimeagen moderator is logged in, they can make use of the accepted / rejected / none drop down

## How Voting Works
* the user is not logged in: they get met with a "you must be logged in to vote"
* the user is logged in but not subscribed: They can vote and make comments.
* the user is logged in and subscribed:
* twitch prime / tier 1: when they vote they get +2 like / dislike
* t2 (twitch only): +4
* t3 (twitch only): +10
* Karma:
  * <100: +0
  * 100 - 500: +1
  * 500 - 1000: +2
  * 1000 - 10000: +5
  * +10000: +10

## Karma
* if a user makes a post:
  * if ThePrimeagen "accepted", +50
  * if ThePrimeagen "rejected", -50
  * every up vote +1 Karma
  * every down vote -1 Karma
* if someone's account is below 0
  * once a day (Cloudflare cron) will +1 karma

## Posting Content
* You cannot post content with -100 karma
* you must be logged in to post content

## Content Page
* Displays the content /post/{id}
  * large embedded content display (twitter / youtube)
* comments are sorted by most recent
* votes at top
* voting up and down button
* Status
  * if rejected, the title should be striked through, and content hidden but a link is provided.
  * if none link and embedded content
  * if accepted, green checkmark, link, and embedded


