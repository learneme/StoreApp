# StoreApp
Small app that will help to manage learn me store

# Progress
- Create the Repo
- Creates Django project
- Create Apps for diffirent part of the project
- Setting urls for the project and the apps
- Creating templates and static folder (for styles and static files)
- Install the app using settings.py
- Added Vite for front end
- Configured vite build
- Configured Django api in settings
- Create the models for database (finished for fomation stock and store just need feedback)
- Configured the jwt in settings
- Finished management app it help give tasks and also it can be used zith reminder to remind worker 
- Fixing the routes (urls.py) # add the api
- Finished formations app it include formation/program (group of related formations) student can sing in and join formation  
- Worker can manage student and formation and make formation groups
- Worker can take student attandence
- Finished the UI for Stock (front end with vite)
- Build the API
- maybe add tasks section to keep check on tasks and timeline for them
# TODO
- Working on the homepage
- Working on the store app




# Database diagram

Basic diagram need feedback

```mermaid
  

erDiagram

Blocks{

    INTEGER block_id Pk

    TEXT block_name

}

  

SubBlocks{

    INTEGER sub_block_id Pk

    TEXT sub_block_name

    INTEGER parent_block_id Fk

}

Products{

    INTEGER id Pk
    TEXT name
    TEXT image
    INTEGER price
    INTEGER quantity
    TEXT place
    INTEGER sub_block_id Fk

}
Workers{
    INTEGER id Pk
    TEXT name
    TEXT family_name
    TEXT role
    TEXT password
    INTEGER number
    
}
Clients{
    INTEGER id Pk
    INTEGER name
    TEXT family_name
    TEXT company
    INTEGER number
}



Stock_Update{
    INTEGER update_id Pk
    INTEGER update_date
    TEXT action_type
    TEXT note

    INTEGER item_id Fk
    INTEGER worker_id Fk
    
}

Sells{
    INTEGER id Pk
    INTEGER sell_date
    NTEGER quantity

    INTEGER product_id Fk
    INTEGER worker_id Fk
    INTEGER client_id Fk
    
}

Formations{
    INTEGER id Pk
    TEXT name
    TEXT description
    TEXT level
    INTEGER price
    
}

Students{
    INTEGER id Pk
    TEXT name
    TEXT family_name
    TEXT education
    INTEGER number
    
}

Seasons{
    INTEGER id Pk
    INTEGER start_date
    INTEGER end_date
    INTEGER formation_id Fk
}

Enrolls{
    INTEGER id Pk
    INTEGER student_id Fk
    INTEGER season_id Fk
}


Blocks ||--|{ SubBlocks: "have"

SubBlocks ||--|{ Products: "have"

Products ||--|{ Stock_Update: "update"

Workers ||--|{ Stock_Update: "did"

Workers ||--|{ Sells: "sold" 

Clients ||--|{ Sells: "bought"

Formations ||--|{ Seasons:"active class"

Enrolls ||--|{ Seasons:"Mapped to student"

Enrolls ||--|{ Students:"Study at"
```

i am working in store that sell electronic component i am building web project to  help organize the work 

i used django and vite


 the project divided into apps 
for each django app i also created vite app for it ui
i finished stock app that can be used to add product to the stock and manage items and display and search for them now 


i want to make second app thatcalled management i set basic configuration i need to make the models the admin then the views and the api

this app should be accessible only by worker super user can create tasks and reminer users staff can create onlw the reminders or set task as done

fore the model i am thinking of 2 tables 

task have name start date end date timeline user assigned to or group for everyone to work on task

description ofc for the task

reminder table user can also create reminder or to-do so he can check what he didbnt finish or set so he organize himself reminder have name description and created date end time limit

reminder are private users staff cant see each others reminder


start by creating model and admin.py and serializers and views


ofc in gui it show only undone tasks or inchecked reminder and they can be filtred by group

also user can see only task assigned to him or the group cant see tasks assigned to others



The store also represent small school that teach formation

i created django app to for the formations 

i want it to cover the following functionality

first nrml user can check our fomation lists filter or search them by category or tag or level

each formation have title ofc descipton and image and it also good to include video we represent it

also each formation have hours (how much hourse) it take to finish it for example 25 hours divided by 7 week or something

formation also can be grouped into program like electronic 1 2 3 ...

formation have price and program also have price

when clicking formation we can see it page the page that descib it with images and stuffs

peoples can make account as studend and when they do they can add formations to want to learn or something like that and also they can apply to formation student must include phone number and email and ofc their password


when applying for formation they need to be validated by worker this done by step they call to make sure they are really interested in this state they become selected for formation and before season start he call again asking for payment and then validate them

if they pay they become validated if not they get rejected or some other state

worker can see all formation and edite them

worker can edit student state and create student for example if they call or send email asking to be added for formation

worker can create season which has start and end date , season also have fixed number of student set and worker can start it when all number of student are set or force start it even number isnt complated in this case it should show that number is not complated

worker can also see all seasons

worker can manage attandance for student each time they have class till season end

worker can see the student atandacne

worker can also change state of student when they finish the payment or set them as left if they left or some other state if they left without finishing like if they quit if the finish end pay he can set this

feel free to improve my idea and add to it so far i think this all what i got

worker ofc can also see all student and he can see season and formations they took