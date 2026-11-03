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