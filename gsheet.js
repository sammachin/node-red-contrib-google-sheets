let {auth, sheets: sheetsApi} = require('@googleapis/sheets');

module.exports = function(RED) {
    function gSheet(config) {
        RED.nodes.createNode(this, config);
        var node = this;
        try {
          this.creds = JSON.parse(RED.nodes.getNode(config.creds).credentials.creds);
        } catch (e) {
          this.creds = null;
          node.status({fill:"red", shape:"ring", text:"invalid credentials"});
        }
        this.method = config.method;
        this.flatten = config.flatten
        node.on('input', function(msg) {
          if(!node.creds){
            node.error("Google Sheets credentials are missing or invalid");
            node.status({fill:"red", shape:"ring", text:"invalid credentials"});
            return;
          }
          if(!config.sheet){
            this.sheet = msg.sheet
          } else {
            this.sheet = config.sheet;
          }
          if(!config.cells){
            if (msg.cells){
              this.cells = msg.cells
            } else{
              this.cells = msg.topic // May remove this in the future now that msg.cells is the recommended approach,
            }
          } else {
            this.cells = config.cells;
          }
			    let jwtClient = new auth.JWT({
			       email: this.creds.client_email,
			       key: this.creds.private_key,
			       scopes: ['https://www.googleapis.com/auth/spreadsheets']
			     });
           let sheet = this.sheet;
           let cells = this.cells;
           let method = this.method;
           let flaten = this.flatten;
           let sheets = sheetsApi('v4');
			     jwtClient.authorize(function (err, tokens) {
			       if (err) {
			         node.error("Auth Error: " +err);
			         return;
			       } else {
               switch(method) {
                 case 'get':
    				       sheets.spreadsheets.values.get({
    				         auth: jwtClient,
    				         spreadsheetId: sheet,
    				         range: cells
    				       }, function (err, response) {
    				         if (err) {
    						       node.error('The API returned an error: ' + err, msg);
    				         } else {
                       let values = response.data.values || [];
                       if (flaten){
                        msg.payload = values.flat();
                       } else {
                        msg.payload = values;
                       }
    						       node.send(msg);
    				         }
    			         });
                   break;
                 case 'append':
                   if (Array.isArray(msg.payload)){
                     if (Array.isArray(msg.payload[0])){
                       msg.payload = {"values": msg.payload}
                     } else {
                       msg.payload = {"values": [msg.payload]}
                     }   
                   } else{
                     msg.payload = {"values": [[msg.payload]]}
                   }
    				       sheets.spreadsheets.values.append({
    				         auth: jwtClient,
    				         spreadsheetId: sheet,
    				         range: cells,
                     valueInputOption: "USER_ENTERED",
                     insertDataOption: "INSERT_ROWS",
                     resource: msg.payload
    				       }, function (err, response) {
    				         if (err) {
    						       node.error('The API returned an error: ' + err, msg);
    				         } else {
    						       msg.payload = response.data.updates;
    						       node.send(msg);
    				         }
    			         });
                   break;
                 case 'update':
                   if (Array.isArray(msg.payload)){
                     if (Array.isArray(msg.payload[0])){
                       msg.payload = {"values": msg.payload}
                     } else {
                       msg.payload = {"values": [msg.payload]}
                     }   
                   } else{
                     msg.payload = {"values": [[msg.payload]]}
                   }
    				       sheets.spreadsheets.values.update({
    				         auth: jwtClient,
    				         spreadsheetId: sheet,
    				         range: cells,
                     valueInputOption: "USER_ENTERED",
                     resource: msg.payload
    				       }, function (err, response) {
    				         if (err) {
    						       node.error('The API returned an error: ' + err, msg);
    				         } else {
    						       msg.payload = response.data
    						       node.send(msg);
    				         }
    			         });
                   break;
                 case 'clear':
    				       sheets.spreadsheets.values.clear({
    				         auth: jwtClient,
    				         spreadsheetId: sheet,
    				         range: cells,
    				       }, function (err, response) {
    				         if (err) {
    						       node.error('The API returned an error: ' + err, msg);
    				         } else {
    						       msg.payload = response.data;
    						       node.send(msg);
    				         }
    			         });
                  break;             
               } 
             }
			     });
        });
  }
  
  function gauth(n){
     RED.nodes.createNode(this, n);
     this.creds = n.creds;
  }
  RED.nodes.registerType("GSheet",gSheet);
  RED.nodes.registerType("gauth",gauth,{
   credentials: {
     creds: {type:"text"}
   }
  });  
}