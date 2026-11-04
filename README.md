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
- Finished the UI for Stock (front end with vite)
# TODO
- Targeting the store UI
- Targeting the homepage
- Fixing the routes (urls.py) # add the api
- Add login/register mechanism
- Build the API
- maybe add tasks section to keep check on tasks and timeline for them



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