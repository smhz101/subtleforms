type: Changed

Every entry and form now goes to the Trash first, and only something already in the Trash can be deleted permanently. The Delete Behavior setting is gone. API requests follow the same rule: DELETE moves to the Trash and needs force=1 on a trashed item to delete it, the bulk delete action works on trashed entries only, and a saved delete_behavior value is accepted and ignored. The builder still removes a new form that was closed without changes. The Trash keeps entries until they are deleted, and can be emptied automatically after a chosen number of days when that setting is on.
